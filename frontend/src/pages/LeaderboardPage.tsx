import React, { useCallback, useEffect, useState } from 'react';
import { Award, RefreshCw, Trophy } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useMatchRealtime } from '../context/MatchRealtimeContext';
import type { LeaderboardEntry } from '../types';

export const LeaderboardPage: React.FC = () => {
  const { matchId, leaderboardVersion } = useMatchRealtime();
  const { user } = useAuth();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await apiRequest<{ leaderboard: LeaderboardEntry[] }>(`/api/matches/${matchId}/leaderboard`, {
        token: null,
      });
      setEntries(res.leaderboard);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load leaderboard.');
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    void load();
  }, [load, leaderboardVersion]);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
            <Trophy className="w-7 h-7 text-amber-400" />
            Prediction Leaderboard
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Live rankings updated automatically after every completed over.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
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

      {loading ? (
        <div className="card-surface rounded-2xl h-64 animate-pulse" />
      ) : entries.length === 0 ? (
        <div className="card-surface rounded-2xl p-10 text-center space-y-2">
          <Award className="w-10 h-10 text-slate-600 mx-auto" />
          <p className="text-white font-semibold">No predictions scored yet</p>
          <p className="text-xs text-slate-400">Submit a next-over prediction to claim the #1 spot on the board!</p>
        </div>
      ) : (
        <div className="card-surface rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-white/10 bg-slate-950/40">
                  <th className="text-left px-4 py-3 font-semibold">Rank</th>
                  <th className="text-left px-4 py-3 font-semibold">Fan</th>
                  <th className="text-right px-4 py-3 font-semibold">Points</th>
                  <th className="text-right px-4 py-3 font-semibold">Exact</th>
                  <th className="text-right px-4 py-3 font-semibold hidden sm:table-cell">Adjacent</th>
                  <th className="text-right px-4 py-3 font-semibold hidden sm:table-cell">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {entries.map((entry) => {
                  const isMe = user?.id === entry.userId;
                  const rankBadge =
                    entry.rank === 1
                      ? 'bg-amber-400 text-slate-950'
                      : entry.rank === 2
                        ? 'bg-slate-300 text-slate-950'
                        : entry.rank === 3
                          ? 'bg-amber-700 text-white'
                          : 'bg-white/10 text-slate-300';
                  return (
                    <tr
                      key={entry.userId}
                      className={isMe ? 'bg-emerald-500/10' : 'hover:bg-white/[0.03]'}
                    >
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex w-7 h-7 rounded-full items-center justify-center font-mono-score text-xs font-extrabold ${rankBadge}`}
                        >
                          {entry.rank}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-white">
                        {entry.username}
                        {isMe && (
                          <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                            YOU
                          </span>
                        )}
                      </td>
                      <td className="text-right px-4 py-3 font-mono-score font-extrabold text-emerald-300 text-base">
                        {entry.totalPoints}
                      </td>
                      <td className="text-right px-4 py-3 font-mono-score text-white">
                        {entry.correctPredictions}
                      </td>
                      <td className="text-right px-4 py-3 font-mono-score text-sky-300 hidden sm:table-cell">
                        {entry.adjacentPredictions}
                      </td>
                      <td className="text-right px-4 py-3 font-mono-score text-slate-400 hidden sm:table-cell">
                        {entry.totalPredictions}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
