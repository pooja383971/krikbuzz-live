import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, RefreshCw } from 'lucide-react';
import { apiRequest } from '../api/client';
import type { MatchSummaryItem } from '../types';

export const MatchesPage: React.FC = () => {
  const [matches, setMatches] = useState<MatchSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ matches: MatchSummaryItem[] }>('/api/matches', { token: null });
      setMatches(res.matches);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load matches.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 8000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Live & Upcoming Matches</h1>
          <p className="text-sm text-slate-400 mt-1">
            Select a match to enter the full real-time Match Centre.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {error && (
        <div role="alert" className="card-surface rounded-xl p-4 border-rose-500/40 text-rose-200 text-sm">
          {error}
        </div>
      )}

      {loading && matches.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="card-surface rounded-2xl p-6 h-48 animate-pulse" />
          ))}
        </div>
      ) : matches.length === 0 ? (
        <div className="card-surface rounded-2xl p-10 text-center text-slate-400">
          No matches found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {matches.map((m) => (
            <Link
              key={m.id}
              to={`/matches/${m.id}`}
              className={`rounded-2xl p-5 transition-all hover:-translate-y-0.5 block group ${
                m.status === 'LIVE' ? 'card-surface-glow' : 'card-surface hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    m.status === 'LIVE'
                      ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                      : m.status === 'COMPLETED'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                  }`}
                >
                  {m.status === 'LIVE' && <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse-live" />}
                  {m.status}
                </span>
                <span className="text-xs font-mono-score text-slate-400">
                  ID: <strong className="text-slate-200">{m.id}</strong>
                </span>
              </div>

              <h2 className="text-lg font-extrabold text-white">{m.title}</h2>
              <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                <MapPin className="w-3 h-3 text-emerald-400" />
                {m.venue}
              </p>

              <div className="mt-4 pt-3 border-t border-white/10 space-y-2">
                {m.inningsSummary.length > 0 ? (
                  m.inningsSummary.map((inn) => (
                    <div key={inn.number} className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-slate-200">{inn.battingTeamShort}</span>
                      <span className="font-mono-score font-bold text-white">
                        {inn.runs}/{inn.wickets} <span className="text-xs font-normal text-slate-400">({inn.overs} ov)</span>
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="text-xs text-slate-400">
                    {m.format} · {m.oversPerInnings} overs · {m.status === 'UPCOMING' ? 'Scheduled' : 'Pending'}
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between text-xs font-semibold text-emerald-400">
                <span>{m.resultText || (m.status === 'LIVE' ? `Live feed · seq #${m.lastSeq}` : 'View Match Details')}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
