import { prisma } from '../../db/prisma';
import { AppError } from '../../lib/errors';
import { signToken } from '../../lib/jwt';
import { hashPassword, verifyPassword } from '../../lib/password';
import type { LoginInput, SignupInput } from './auth.schemas';

export function sanitizeUser(user: {
  id: string;
  email: string;
  name: string;
  role: 'FAN' | 'ADMIN';
  createdAt: Date;
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
  };
}

export async function signupUser(input: SignupInput) {
  const email = input.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError(409, 'An account with this email already exists.', 'EMAIL_EXISTS');
  }

  const passwordHash = await hashPassword(input.password);
  // Public signup ALWAYS assigns FAN role; ADMIN cannot be self-assigned.
  const user = await prisma.user.create({
    data: {
      email,
      name: input.name,
      passwordHash,
      role: 'FAN',
    },
  });

  const token = signToken({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });

  return { token, user: sanitizeUser(user) };
}

export async function loginUser(input: LoginInput) {
  const email = input.email.toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const token = signToken({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });

  return { token, user: sanitizeUser(user) };
}

export async function getUserProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      predictions: {
        select: { points: true, isExact: true, status: true },
      },
      _count: {
        select: { chatMessages: true, predictions: true },
      },
    },
  });
  if (!user) {
    throw new AppError(404, 'User not found.', 'NOT_FOUND');
  }

  const totalPoints = user.predictions.reduce((sum, p) => sum + p.points, 0);
  const correctPredictions = user.predictions.filter((p) => p.isExact).length;

  return {
    ...sanitizeUser(user),
    stats: {
      totalPoints,
      totalPredictions: user._count.predictions,
      correctPredictions,
      chatMessagesSent: user._count.chatMessages,
    },
  };
}
