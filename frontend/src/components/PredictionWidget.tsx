import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Lock, Target } from 'lucide-react';
import { ApiError, apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { MatchDetailResponse, PredictionRecord } from '../types';

const BUCKETS: Array<{ id: '0-5' | '6-10' | '11+'; label: string; desc: string }> = [
  { id: '0-5', label: '0–5 runs', desc: 'Quiet over' },
  { id: '6-10', label: '6–10 runs', desc: 'Balanced over' },
  { id: '11+', label: '11+ runs', desc: 'Big over!' },
];

export const PredictionWidget: React.FC<{ detail: MatchDetailResponse; matchId: string }> = ({
  detail,
  matchId,
}) => {
  const { user } = useAuth();
  const activeInn = detail.activeInnings;
  const openOver = activeInn?.nextOpenPredictionOver ?? null;
  const currentInnings = activeInn?.inningsNumber ?? detail.match.currentInningsNumber;

  const [selectedBucket, setSelectedBucket] = useState<'0-5' | '6-10' | '11+'>('6-10');
  const [myPredictions, setMyPredictions] = useState<PredictionRecord[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadMine = useCallback(async () => {
    if (!user) {
      setMyPredictions([]);
      return;
    }
    try {
      const res = await apiRequest<{ predictions: PredictionRecord[] }>(`/api/matches/${matchId}/predictions/me`);
      setMyPredictions(res.predictions);
    } catch {
      // Keep previous
    }
  }, [matchId, user]);

  useEffect(() => {
    void loadMine();
  }, [loadMine, detail.match.lastSeq]);

  const alreadyPredictedOpenOver =
    openOver !== null && myPredictions.some((p) => p.innings === currentInnings && p.over === openOver);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || openOver === null) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await apiRequest(`/api/matches/${matchId}/predictions`, {
        method: 'POST',
        body: JSON.stringify({
          innings: currentInnings,
          over: openOver,
          bucket: selectedBucket,
        }),
      });
      setFeedback({ type: 'success', text: `Locked in ${selectedBucket} runs for Innings ${currentInnings}, Over ${openOver}!` });
      await loadMine();
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Unable to submit prediction.';
      setFeedback({ type: 'error', text: message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="card-surface rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Target className="w-4 h-4 text-emerald-400" />
            Next-Over Predictor
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Exact bucket: <span className="text-emerald-300 font-semibold">10 pts</span> · Adjacent:{' '}
            <span className="text-sky-300 font-semibold">3 pts</span> · Locked on first ball
          </p>
        </div>
        {openOver !== null ? (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
            INN {currentInnings} · OV {openOver} OPEN
          </span>
        ) : (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-700/60 text-slate-300 flex items-center gap-1">
            <Lock className="w-3 h-3" /> Closed
          </span>
        )}
      </div>

      {!user ? (
        <div className="rounded-xl bg-slate-950/60 border border-white/10 p-4 text-center space-y-2.5">
          <p className="text-sm text-slate-300">Log in to submit predictions and climb the live leaderboard.</p>
          <Link
            to="/login"
            className="inline-flex px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors"
          >
            Login to Predict
          </Link>
        </div>
      ) : openOver === null ? (
        <div className="rounded-xl bg-slate-950/60 border border-white/10 p-4 text-center text-xs text-slate-400">
          All overs in this innings have started or finished. New predictions open when the next innings starts.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Select runs bucket">
            {BUCKETS.map((b) => {
              const active = selectedBucket === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setSelectedBucket(b.id)}
                  className={`p-3 rounded-xl border text-center transition-all ${
                    active
                      ? 'bg-emerald-500/20 border-emerald-400 text-white shadow-lg shadow-emerald-500/10'
                      : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <div className="font-mono-score font-bold text-sm">{b.label}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{b.desc}</div>
                </button>
              );
            })}
          </div>

          <button
            type="submit"
            disabled={submitting || alreadyPredictedOpenOver}
            className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-bold text-sm transition-colors flex items-center justify-center gap-2"
          >
            {alreadyPredictedOpenOver ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                Already predicted Over {openOver}
              </>
            ) : submitting ? (
              'Submitting…'
            ) : (
              `Lock Prediction (${selectedBucket}) for Over ${openOver}`
            )}
          </button>
        </form>
      )}

      {feedback && (
        <div
          role="alert"
          className={`text-xs rounded-lg px-3 py-2 border ${
            feedback.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-200'
              : 'bg-rose-500/15 border-rose-500/30 text-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {user && myPredictions.length > 0 && (
        <div className="pt-3 border-t border-white/10 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Your Predictions</div>
          <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
            {[...myPredictions].reverse().map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between text-xs bg-slate-950/50 border border-white/5 rounded-lg px-3 py-2"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono-score text-slate-300 font-semibold">
                    I{p.innings}·O{p.over}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-white font-mono-score font-bold">
                    {p.bucket}
                  </span>
                </div>
                {p.status === 'SCORED' ? (
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400 font-mono-score">
                      Actual {p.actualRuns} ({p.actualBucket})
                    </span>
                    <span
                      className={`font-mono-score font-bold px-1.5 py-0.5 rounded ${
                        p.points === 10
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : p.points === 3
                            ? 'bg-sky-500/20 text-sky-300'
                            : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      +{p.points}
                    </span>
                  </div>
                ) : (
                  <span className="flex items-center gap-1 text-amber-300">
                    <Clock className="w-3 h-3" /> Pending
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
