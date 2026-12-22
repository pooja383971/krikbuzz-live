import React, { useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { BallEventRecord } from '../types';
import { getBallChipStyle } from './ScoreboardHero';

function shortSymbol(ball: BallEventRecord): string {
  if (ball.isWicket) return 'W';
  if (ball.extraType === 'WIDE') return ball.extras > 1 ? `${ball.extras}Wd` : 'Wd';
  if (ball.extraType === 'NO_BALL') return ball.runsOffBat > 0 ? `${ball.totalRuns}Nb` : 'Nb';
  if (ball.extraType === 'BYE') return `${ball.extras}B`;
  if (ball.extraType === 'LEG_BYE') return `${ball.extras}Lb`;
  return String(ball.runsOffBat);
}

export const BallFeed: React.FC<{ balls: BallEventRecord[]; matchId: string; maxItems?: number }> = ({
  balls,
  matchId,
  maxItems = 25,
}) => {
  const { user } = useAuth();
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const visible = balls.slice(0, maxItems);

  const retryCommentary = async (ballId: string) => {
    setRetryingId(ballId);
    try {
      await apiRequest(`/api/matches/${matchId}/balls/${ballId}/commentary`, { method: 'POST' });
    } catch {
      // Quietly ignore
    } finally {
      setRetryingId(null);
    }
  };

  if (visible.length === 0) {
    return (
      <div className="card-surface rounded-2xl p-8 text-center">
        <p className="text-slate-300 font-medium">Waiting for the first delivery…</p>
        <p className="text-xs text-slate-400 mt-1">
          The live demo simulator delivers a new ball every few seconds.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5" role="feed" aria-label="Ball-by-ball live commentary">
      {visible.map((ball, index) => {
        const sym = shortSymbol(ball);
        const score = ball.scoreSnapshot as { runs?: number; wickets?: number; overs?: string } | undefined;
        return (
          <article
            key={`${ball.seq}-${ball.id}`}
            className={`card-surface rounded-xl p-3.5 sm:p-4 transition-all ${
              index === 0 ? 'border-emerald-500/35 animate-ball-in' : ''
            } ${ball.isWicket ? 'bg-rose-950/25 border-rose-500/35' : ''}`}
          >
            <div className="flex items-start gap-3">
              {/* Over + Ball Badge */}
              <div className="flex flex-col items-center gap-1 shrink-0 w-12">
                <span className="text-[11px] font-mono-score font-bold text-slate-300">
                  {ball.displayOver}
                </span>
                <span
                  className={`min-w-[30px] h-[30px] px-1.5 rounded-full text-xs border flex items-center justify-center font-bold ${getBallChipStyle(sym)}`}
                >
                  {sym}
                </span>
              </div>

              {/* Delivery details + AI commentary */}
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <div className="text-sm font-semibold text-white">
                    {ball.bowlerName} <span className="text-slate-500 font-normal">to</span> {ball.strikerName}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-mono-score text-slate-400">
                    {score?.runs !== undefined && (
                      <span className="text-slate-200 font-semibold">
                        {score.runs}/{score.wickets ?? 0}
                      </span>
                    )}
                    <span>#{ball.seq}</span>
                  </div>
                </div>

                {ball.commentary ? (
                  <p className="text-sm text-slate-200 leading-relaxed">{ball.commentary.text}</p>
                ) : (
                  <p className="text-sm text-slate-400 leading-relaxed">
                    {ball.description}{' '}
                    <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400/80 ml-1">
                      <Sparkles className="w-3 h-3 animate-pulse" />
                      Generating commentary…
                    </span>
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
                  <div className="flex items-center gap-1.5 text-[10px]">
                    {ball.commentary && (
                      <span
                        className={`px-1.5 py-0.5 rounded font-semibold uppercase tracking-wide ${
                          ball.commentary.isFallback
                            ? 'bg-slate-700/70 text-slate-300'
                            : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {ball.commentary.isFallback ? 'Deterministic Commentary' : 'Gemini AI'}
                      </span>
                    )}
                    {ball.isWicket && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-200 font-bold uppercase">
                        WICKET · {ball.wicketType ?? 'out'}
                      </span>
                    )}
                    {!ball.isLegal && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-semibold uppercase">
                        Extra ball
                      </span>
                    )}
                  </div>

                  {user && ball.commentary?.isFallback && (
                    <button
                      type="button"
                      onClick={() => void retryCommentary(ball.id)}
                      disabled={retryingId === ball.id}
                      className="text-[11px] text-slate-400 hover:text-emerald-300 flex items-center gap-1 transition-colors disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${retryingId === ball.id ? 'animate-spin' : ''}`} />
                      Retry AI
                    </button>
                  )}
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
};
