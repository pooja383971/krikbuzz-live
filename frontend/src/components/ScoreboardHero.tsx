import React from 'react';
import { Bell, BellOff, MapPin, Radio, RefreshCw } from 'lucide-react';
import type { MatchDetailResponse } from '../types';
import type { ConnectionState } from '../context/MatchRealtimeContext';

export function getBallChipStyle(symbol: string): string {
  if (symbol === 'W') return 'bg-rose-500 text-white border-rose-400';
  if (symbol === '6') return 'bg-emerald-500 text-slate-950 border-emerald-300 font-extrabold';
  if (symbol === '4') return 'bg-sky-500 text-slate-950 border-sky-300 font-extrabold';
  if (symbol.includes('Wd') || symbol.includes('Nb') || symbol.includes('Lb') || symbol.includes('B')) {
    return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
  }
  if (symbol === '0') return 'bg-slate-800/90 text-slate-400 border-white/10';
  return 'bg-white/10 text-white border-white/15';
}

interface ScoreboardHeroProps {
  detail: MatchDetailResponse;
  connectionState: ConnectionState;
  lastSeq: number;
  replayedCount: number;
  notificationsEnabled: boolean;
  onToggleNotifications: () => void;
  onRefresh: () => void;
}

export const ScoreboardHero: React.FC<ScoreboardHeroProps> = ({
  detail,
  connectionState,
  lastSeq,
  replayedCount,
  notificationsEnabled,
  onToggleNotifications,
  onRefresh,
}) => {
  const { match, activeInnings, innings } = detail;
  const inn1 = innings.find((i) => i.inningsNumber === 1);
  const inn2 = innings.find((i) => i.inningsNumber === 2);
  const onStrike = activeInnings?.batting.find((b) => b.onStrike);
  const nonStrike = activeInnings?.batting.find((b) => b.atCrease && !b.onStrike);
  const currentBowler = activeInnings?.bowling.find((b) => b.isCurrentBowler);
  const recentOvers = activeInnings?.recentOvers.slice(-3) ?? [];

  return (
    <section
      className="card-surface-glow rounded-2xl p-5 sm:p-6 relative overflow-hidden"
      aria-label="Live match scoreboard"
    >
      {/* Top gradient accent line */}
      <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-emerald-400 via-sky-400 to-emerald-500" />

      {/* Header meta row */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
            <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse-live" />
            {match.status === 'LIVE' ? 'LIVE' : match.status}
          </span>
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white/5 text-slate-300 border border-white/10">
            {match.format} · {match.oversPerInnings} ov
          </span>
          <span className="px-2.5 py-1 rounded-full text-xs font-mono-score bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
            SEQ #{lastSeq}
          </span>
          {match.currentCycle > 1 && (
            <span className="px-2 py-1 rounded-full text-[11px] font-medium bg-sky-500/10 text-sky-300 border border-sky-500/20">
              Cycle {match.currentCycle}
            </span>
          )}
          {replayedCount > 0 && (
            <span className="px-2 py-1 rounded-full text-[11px] font-medium bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
              Replayed {replayedCount} missed
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleNotifications}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-colors ${
              notificationsEnabled
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200'
                : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
            }`}
            aria-pressed={notificationsEnabled}
            title="Toggle browser push notifications for wickets"
          >
            {notificationsEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{notificationsEnabled ? 'Wicket Alerts On' : 'Wicket Alerts'}</span>
          </button>
          <button
            type="button"
            onClick={onRefresh}
            className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            title="Refresh scorecard"
            aria-label="Refresh scorecard"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Venue & Title */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
            {match.title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 flex items-center gap-1.5 mt-0.5">
            <MapPin className="w-3.5 h-3.5 text-emerald-400" />
            {match.venue}
          </p>
        </div>
        <div className="text-xs text-slate-400 flex items-center gap-1.5">
          <Radio className={`w-3.5 h-3.5 ${connectionState === 'connected' ? 'text-emerald-400' : 'text-amber-400'}`} />
          <span>{connectionState === 'connected' ? 'Real-time feed synced' : 'Reconnecting stream…'}</span>
        </div>
      </div>

      {/* Main Score Display */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        <div className="md:col-span-7 space-y-3">
          {/* Team A / Innings 1 */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center font-extrabold text-sm text-white shadow-lg border border-white/15 shrink-0"
                style={{ backgroundColor: match.teamA.primaryColor }}
              >
                {match.teamA.shortName}
              </div>
              <div>
                <div className="font-bold text-white text-base sm:text-lg flex items-center gap-2">
                  {match.teamA.name}
                  {match.currentInningsNumber === 1 && match.status === 'LIVE' && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                      BATTING
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-400">
                  {inn1 ? `${inn1.overs} overs · RR ${inn1.runRate}` : 'Innings 1'}
                </div>
              </div>
            </div>
            <div
              className={`font-mono-score text-right ${
                match.currentInningsNumber === 1 ? 'text-3xl sm:text-4xl font-extrabold text-white' : 'text-xl font-bold text-slate-300'
              }`}
              aria-live="polite"
            >
              {inn1 ? `${inn1.runs}/${inn1.wickets}` : '0/0'}
            </div>
          </div>

          {/* Team B / Innings 2 */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center font-extrabold text-sm text-slate-950 shadow-lg border border-white/15 shrink-0"
                style={{ backgroundColor: match.teamB.primaryColor }}
              >
                {match.teamB.shortName}
              </div>
              <div>
                <div className="font-bold text-white text-base sm:text-lg flex items-center gap-2">
                  {match.teamB.name}
                  {match.currentInningsNumber === 2 && match.status === 'LIVE' && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                      BATTING
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-400">
                  {inn2 && inn2.legalBalls > 0
                    ? `${inn2.overs} overs · RR ${inn2.runRate}`
                    : inn2?.target
                      ? `Target ${inn2.target}`
                      : 'Yet to bat'}
                </div>
              </div>
            </div>
            <div
              className={`font-mono-score text-right ${
                match.currentInningsNumber === 2 ? 'text-3xl sm:text-4xl font-extrabold text-white' : 'text-xl font-bold text-slate-400'
              }`}
            >
              {inn2 && (inn2.legalBalls > 0 || inn2.runs > 0) ? `${inn2.runs}/${inn2.wickets}` : '—'}
            </div>
          </div>
        </div>

        {/* Metrics & Status Panel */}
        <div className="md:col-span-5 bg-slate-950/50 border border-white/10 rounded-xl p-4 space-y-3">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-white/[0.03] rounded-lg p-2">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">CRR</div>
              <div className="font-mono-score text-lg font-bold text-emerald-300">
                {activeInnings?.runRate.toFixed(2) ?? '0.00'}
              </div>
            </div>
            <div className="bg-white/[0.03] rounded-lg p-2">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                {activeInnings?.requiredRunRate !== null && activeInnings?.requiredRunRate !== undefined ? 'RRR' : 'OVERS'}
              </div>
              <div className="font-mono-score text-lg font-bold text-sky-300">
                {activeInnings?.requiredRunRate !== null && activeInnings?.requiredRunRate !== undefined
                  ? activeInnings.requiredRunRate.toFixed(2)
                  : activeInnings?.overs ?? '0.0'}
              </div>
            </div>
            <div className="bg-white/[0.03] rounded-lg p-2">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                {activeInnings?.target !== null && activeInnings?.target !== undefined ? 'NEED' : 'EXTRAS'}
              </div>
              <div className="font-mono-score text-lg font-bold text-amber-300">
                {activeInnings?.target !== null && activeInnings?.target !== undefined
                  ? activeInnings.runsNeeded ?? 0
                  : activeInnings?.extras.total ?? 0}
              </div>
            </div>
          </div>

          {match.resultText ? (
            <div className="text-xs font-semibold text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-3 py-2 text-center">
              {match.resultText}
            </div>
          ) : activeInnings?.target ? (
            <div className="text-xs font-medium text-sky-200 bg-sky-500/10 border border-sky-500/25 rounded-lg px-3 py-2 text-center">
              {activeInnings.battingTeam.name} need <span className="font-bold font-mono-score">{activeInnings.runsNeeded}</span> runs from{' '}
              <span className="font-bold font-mono-score">{activeInnings.ballsRemaining}</span> balls
            </div>
          ) : null}

          {/* Active crease players */}
          <div className="space-y-1.5 text-xs pt-1 border-t border-white/10">
            <div className="flex justify-between gap-2">
              <span className="text-slate-300 truncate">
                <span className="text-emerald-400 font-bold mr-1">*</span>
                {onStrike?.name ?? 'Awaiting opener'}
              </span>
              <span className="font-mono-score text-white font-semibold shrink-0">
                {onStrike ? `${onStrike.runs} (${onStrike.balls})` : '—'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-400 truncate pl-3">
                {nonStrike?.name ?? 'Awaiting non-striker'}
              </span>
              <span className="font-mono-score text-slate-300 shrink-0">
                {nonStrike ? `${nonStrike.runs} (${nonStrike.balls})` : '—'}
              </span>
            </div>
            {currentBowler && (
              <div className="flex justify-between gap-2 pt-1 border-t border-white/5 text-slate-300">
                <span className="truncate">
                  <span className="text-[10px] uppercase tracking-wider text-slate-500 mr-1.5">Bowl</span>
                  {currentBowler.name}
                </span>
                <span className="font-mono-score text-emerald-300 font-semibold shrink-0">
                  {currentBowler.wickets}-{currentBowler.runs} ({currentBowler.overs})
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Overs Strip */}
      {recentOvers.length > 0 && (
        <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center gap-3">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
            Recent Overs
          </span>
          <div className="flex flex-wrap items-center gap-3">
            {recentOvers.map((over) => (
              <div
                key={over.overNumber}
                className="flex items-center gap-1.5 bg-slate-950/50 border border-white/10 rounded-lg px-2.5 py-1"
              >
                <span className="text-[11px] font-mono-score text-slate-400 mr-1">
                  O{over.overNumber}:
                </span>
                <div className="flex items-center gap-1">
                  {over.symbols.map((sym, idx) => (
                    <span
                      key={idx}
                      className={`min-w-[22px] h-[22px] px-1 rounded-full text-[10px] font-bold border flex items-center justify-center ${getBallChipStyle(sym)}`}
                    >
                      {sym}
                    </span>
                  ))}
                </div>
                <span className="text-[11px] font-mono-score text-emerald-300 ml-1">
                  = {over.runs}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
