import React from 'react';
import { useMatchRealtime } from '../context/MatchRealtimeContext';
import { ChatWidget } from '../components/ChatWidget';

export const ChatPage: React.FC = () => {
  const { matchId, detail, chatMessages, appendLocalChat } = useMatchRealtime();

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Fan Chat</h1>
        <p className="text-sm text-slate-400 mt-1">
          Live conversation for <strong className="text-slate-200">{detail?.match.title ?? 'Demo Match'}</strong>.
          Protected by backend rate limiting (5 msgs / 10s) and AI moderation (HTTP 422 on abuse).
        </p>
      </div>
      <ChatWidget matchId={matchId} messages={chatMessages} onSent={appendLocalChat} tall />
    </div>
  );
};
