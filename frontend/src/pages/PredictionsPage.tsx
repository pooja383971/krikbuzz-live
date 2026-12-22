import React from 'react';
import { Link } from 'react-router-dom';
import { Trophy } from 'lucide-react';
import { useMatchRealtime } from '../context/MatchRealtimeContext';
import { PredictionWidget } from '../components/PredictionWidget';

export const PredictionsPage: React.FC = () => {
  const { detail, loading } = useMatchRealtime();

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Over Predictions</h1>
          <p className="text-sm text-slate-400 mt-1">
            Predict runs before the over starts. Lock in 10 pts for an exact call or 3 pts for an adjacent bucket!
          </p>
        </div>
        <Link
          to="/leaderboard"
          className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-200 text-xs font-bold flex items-center gap-1.5"
        >
          <Trophy className="w-4 h-4" />
          View Leaderboard
        </Link>
      </div>

      {/* Scoring Rules Card */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { pts: '10 pts', label: 'Exact Bucket', color: 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10' },
          { pts: '3 pts', label: 'Adjacent Bucket', color: 'text-sky-300 border-sky-500/30 bg-sky-500/10' },
          { pts: '0 pts', label: 'Non-Adjacent', color: 'text-slate-300 border-white/10 bg-white/5' },
        ].map((r) => (
          <div key={r.label} className={`rounded-xl border p-3 text-center ${r.color}`}>
            <div className="font-mono-score text-lg font-extrabold">{r.pts}</div>
            <div className="text-[11px] font-medium opacity-90">{r.label}</div>
          </div>
        ))}
      </div>

      {loading && !detail ? (
        <div className="card-surface rounded-2xl p-8 animate-pulse h-56" />
      ) : detail ? (
        <PredictionWidget detail={detail} matchId={detail.match.id} />
      ) : (
        <div className="card-surface rounded-2xl p-8 text-center text-slate-400">
          Match data unavailable right now.
        </div>
      )}
    </div>
  );
};
