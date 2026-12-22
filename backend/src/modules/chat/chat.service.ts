import { z } from 'zod';
import { prisma } from '../../db/prisma';
import { AppError } from '../../lib/errors';
import { SlidingWindowRateLimiter } from '../../lib/rateLimiter';
import { moderateChatMessage } from '../ai/ai.service';
import { realtimeHub } from '../realtime/realtimeHub';

// Official M5 rule: max 5 messages per user every 10 seconds
export const chatRateLimiter = new SlidingWindowRateLimiter(5, 10_000);

export const postChatSchema = z.object({
  text: z.string().trim().min(1, 'Message cannot be empty.').max(500, 'Message cannot exceed 500 characters.'),
});

export type PostChatInput = z.infer<typeof postChatSchema>;

function sanitizeDisplayText(text: string): string {
  // Remove raw null bytes and control chars while keeping normal punctuation & emojis intact.
  // React escapes HTML on render; never interpret chat text as raw HTML.
  return text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

export async function getMatchChatHistory(matchId: string, limit = 80) {
  const match = await prisma.match.findUnique({ where: { id: matchId }, select: { id: true } });
  if (!match) {
    throw new AppError(404, `Match "${matchId}" not found.`, 'MATCH_NOT_FOUND');
  }

  const safeLimit = Math.min(200, Math.max(1, limit));
  const messages = await prisma.chatMessage.findMany({
    where: { matchId: match.id },
    orderBy: { createdAt: 'desc' },
    take: safeLimit,
  });

  return messages.reverse().map((m) => ({
    id: m.id,
    matchId: m.matchId,
    userId: m.userId,
    username: m.username,
    text: m.text,
    moderationSource: m.moderationSource,
    createdAt: m.createdAt.toISOString(),
  }));
}

export async function postMatchChatMessage(params: {
  matchId: string;
  user: { id: string; name: string };
  input: PostChatInput;
}) {
  const { matchId, user, input } = params;

  const match = await prisma.match.findUnique({ where: { id: matchId }, select: { id: true } });
  if (!match) {
    throw new AppError(404, `Match "${matchId}" not found.`, 'MATCH_NOT_FOUND');
  }

  // 1. Enforce backend rate limit (5 messages / 10 seconds per user)
  const rate = chatRateLimiter.consume(user.id);
  if (!rate.allowed) {
    const retrySeconds = Math.max(1, Math.ceil(rate.retryAfterMs / 1000));
    throw new AppError(
      429,
      `Rate limit exceeded. Maximum 5 messages every 10 seconds. Please retry in ${retrySeconds}s.`,
      'RATE_LIMITED',
      { retryAfterMs: rate.retryAfterMs },
    );
  }

  const cleanText = sanitizeDisplayText(input.text);
  if (!cleanText) {
    throw new AppError(400, 'Message cannot be empty.', 'VALIDATION_ERROR');
  }

  // 2. Backend AI moderation (Gemini + deterministic fallback). Reject with HTTP 422; do NOT persist or broadcast!
  const moderation = await moderateChatMessage(cleanText);
  if (!moderation.allowed) {
    throw new AppError(
      422,
      `Message blocked by moderation (${moderation.category}): ${moderation.reason}`,
      'MODERATION_REJECTED',
      {
        category: moderation.category,
        reason: moderation.reason,
        source: moderation.source,
      },
    );
  }

  // 3. Persist approved message
  const saved = await prisma.chatMessage.create({
    data: {
      matchId: match.id,
      userId: user.id,
      username: user.name,
      text: cleanText,
      moderationSource: moderation.source,
    },
  });

  const payload = {
    id: saved.id,
    matchId: saved.matchId,
    userId: saved.userId,
    username: saved.username,
    text: saved.text,
    moderationSource: saved.moderationSource,
    createdAt: saved.createdAt.toISOString(),
  };

  // 4. Broadcast to all connected clients in real time
  realtimeHub.publish({
    type: 'chat',
    matchId: match.id,
    message: payload,
  });

  return payload;
}
