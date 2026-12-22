import React, { useState } from 'react';
import { Bot, Mic, MicOff, Send, ShieldCheck } from 'lucide-react';
import { ApiError, apiRequest } from '../api/client';
import { useVoiceInput } from '../hooks/useVoiceInput';
import type { AskMatchResult } from '../types';

const QUICK_QUESTIONS = [
  'Who is the top scorer?',
  'What is the current score?',
  'How many wickets have fallen?',
  'What is the current run rate?',
  'How many runs were scored in the previous over?',
  'Which team is leading?',
];

interface QAItem {
  question: string;
  answer: string;
  provider: string;
  model: string;
  asOfSeq: number;
}

export const AskMatchWidget: React.FC<{ matchId: string; tall?: boolean }> = ({ matchId, tall = false }) => {
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<QAItem[]>([]);

  const submitQuestion = async (rawQ: string) => {
    const trimmed = rawQ.trim();
    if (!trimmed) return;
    setAsking(true);
    setError(null);
    try {
      const res = await apiRequest<AskMatchResult>(`/api/matches/${matchId}/ask`, {
        method: 'POST',
        body: JSON.stringify({ question: trimmed }),
      });
      setHistory((prev) => [
        {
          question: trimmed,
          answer: res.answer,
          provider: res.provider,
          model: res.model,
          asOfSeq: res.asOfSeq,
        },
        ...prev,
      ]);
      setQuestion('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to answer right now.');
    } finally {
      setAsking(false);
    }
  };

  const { supported: voiceSupported, listening, voiceError, startListening, stopListening } = useVoiceInput(
    (transcript) => {
      setQuestion(transcript);
      void submitQuestion(transcript);
    },
  );

  return (
    <div className="card-surface rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Bot className="w-4 h-4 text-emerald-400" />
            Ask the Match
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Strictly grounded in live PostgreSQL match data. Refuses guesses.
          </p>
        </div>
        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 flex items-center gap-1 shrink-0">
          <ShieldCheck className="w-3 h-3" /> Grounded
        </span>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-1.5">
        {QUICK_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={asking}
            onClick={() => void submitQuestion(q)}
            className="text-[11px] px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-emerald-500/15 hover:text-emerald-200 border border-white/10 text-slate-300 transition-colors"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Question Input + Voice Button */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuestion(question);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about score, top scorer, run rate, overs…"
          maxLength={400}
          aria-label="Ask a question about the match"
          className="flex-1 bg-slate-900 border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400"
        />
        {voiceSupported && (
          <button
            type="button"
            onClick={listening ? stopListening : startListening}
            aria-label={listening ? 'Stop voice input' : 'Ask with voice'}
            title={listening ? 'Stop listening' : 'Voice Ask the Match'}
            className={`px-3 py-2.5 rounded-xl border transition-colors ${
              listening
                ? 'bg-rose-500 border-rose-400 text-white animate-pulse'
                : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
        )}
        <button
          type="submit"
          disabled={asking || !question.trim()}
          aria-label="Ask question"
          className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-bold transition-colors flex items-center gap-1.5"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">{asking ? 'Thinking…' : 'Ask'}</span>
        </button>
      </form>

      {(error || voiceError) && (
        <div role="alert" className="text-xs px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-200">
          {error || voiceError}
        </div>
      )}

      {/* Transcript */}
      <div className={`space-y-2.5 overflow-y-auto pr-1 ${tall ? 'max-h-[420px]' : 'max-h-72'}`}>
        {history.length === 0 ? (
          <div className="rounded-xl bg-slate-950/50 border border-white/5 p-5 text-center text-xs text-slate-400">
            Tap any prompt above or ask your own question — answers come strictly from persisted match statistics.
          </div>
        ) : (
          history.map((item, idx) => (
            <div key={idx} className="rounded-xl bg-slate-950/60 border border-white/10 p-3.5 space-y-2">
              <div className="text-xs font-semibold text-sky-300">Q: {item.question}</div>
              <div className="text-sm text-white leading-relaxed">{item.answer}</div>
              <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-white/5">
                <span className={item.provider === 'gemini' ? 'text-emerald-300 font-semibold' : 'text-slate-400 font-semibold'}>
                  {item.provider === 'gemini' ? `Gemini AI (${item.model})` : `DB-Grounded Fallback (${item.model})`}
                </span>
                <span className="font-mono-score">as of seq #{item.asOfSeq}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
