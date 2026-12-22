import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, MessageSquare, Send, ShieldCheck } from 'lucide-react';
import { ApiError, apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { ChatMessageItem } from '../types';

export const ChatWidget: React.FC<{
  matchId: string;
  messages: ChatMessageItem[];
  onSent?: (msg: ChatMessageItem) => void;
  tall?: boolean;
}> = ({ matchId, messages, onSent, tall = false }) => {
  const { user } = useAuth();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ status?: number; text: string } | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !user) return;

    setSending(true);
    setError(null);
    try {
      const res = await apiRequest<{ message: ChatMessageItem }>(`/api/matches/${matchId}/chat`, {
        method: 'POST',
        body: JSON.stringify({ text: trimmed }),
      });
      setText('');
      onSent?.(res.message);
    } catch (err) {
      if (err instanceof ApiError) {
        setError({ status: err.status, text: err.message });
      } else {
        setError({ text: 'Unable to send message. Please try again.' });
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="card-surface rounded-2xl flex flex-col overflow-hidden">
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-emerald-400" />
          Live Fan Chat
        </h3>
        <span className="text-[10px] font-semibold text-emerald-300 flex items-center gap-1 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
          <ShieldCheck className="w-3 h-3" />
          AI Moderated · 5/10s
        </span>
      </div>

      {/* Messages area */}
      <div
        className={`flex-1 overflow-y-auto px-4 py-3 space-y-2.5 ${tall ? 'h-[420px]' : 'h-72'}`}
        role="log"
        aria-live="polite"
        aria-label="Fan chat messages"
      >
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 text-xs">
            <MessageSquare className="w-6 h-6 mb-2 opacity-40" />
            <p>No messages yet. Start the match banter!</p>
          </div>
        ) : (
          messages.map((m) => {
            const isMine = user?.id === m.userId;
            return (
              <div
                key={m.id}
                className={`rounded-xl px-3 py-2 text-sm max-w-[92%] ${
                  isMine
                    ? 'ml-auto bg-emerald-500/20 border border-emerald-500/30 text-white'
                    : 'bg-slate-950/60 border border-white/10 text-slate-100'
                }`}
              >
                <div className="flex items-center justify-between gap-3 mb-0.5">
                  <span className={`text-[11px] font-bold ${isMine ? 'text-emerald-300' : 'text-sky-300'}`}>
                    {m.username}
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono-score">
                    {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="text-xs sm:text-sm break-words leading-relaxed">{m.text}</p>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Moderation / Rate-Limit Error */}
      {error && (
        <div
          role="alert"
          className={`mx-4 mb-2 px-3 py-2 rounded-lg text-xs border flex items-start gap-2 ${
            error.status === 422
              ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
              : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            {error.status === 422 && <span className="font-bold mr-1">Blocked (HTTP 422):</span>}
            {error.status === 429 && <span className="font-bold mr-1">Slow down (HTTP 429):</span>}
            {error.text}
          </div>
        </div>
      )}

      {/* Composer */}
      <div className="p-3 border-t border-white/10 bg-slate-950/40">
        {user ? (
          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Say something about the match…"
              maxLength={500}
              aria-label="Chat message"
              className="flex-1 bg-slate-900 border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-400"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              aria-label="Send message"
              className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-bold transition-colors flex items-center gap-1.5"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        ) : (
          <div className="flex items-center justify-between gap-2 text-xs text-slate-400 px-1">
            <span>Sign in to join the live chat.</span>
            <Link to="/login" className="text-emerald-400 font-semibold hover:underline">
              Login
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};
