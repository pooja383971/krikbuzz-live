import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { InningsCard, InningsSummaryRecord } from '../types';

export const ScorecardTables: React.FC<{
  innings: InningsCard[];
  summaries: InningsSummaryRecord[];
}> = ({ innings, summaries }) => {
  const [selectedInnings, setSelectedInnings] = useState<number>(innings.length > 1 && innings[1].legalBalls > 0 ? 2 : 1);
  const current = innings.find((i) => i.inningsNumber === selectedInnings) ?? innings[0];
  const summary = summaries.find((s) => s.inningsNumber === current?.inningsNumber);

  if (!current) {
    return (
      <div className="card-surface rounded-2xl p-8 text-center text-slate-400">
        Scorecard will populate once play begins.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Innings selector */}
      <div className="flex flex-wrap gap-2">
        {innings.map((inn) => (
          <button
            key={inn.inningsNumber}
            type="button"
            onClick={() => setSelectedInnings(inn.inningsNumber)}
            className={`px-3.5 py-2 rounded-xl text-sm font-semibold border transition-colors ${
              current.inningsNumber === inn.inningsNumber
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200'
                : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
            }`}
          >
            {inn.battingTeam.shortName} Innings {inn.inningsNumber}{' '}
            <span className="font-mono-score ml-1 text-xs opacity-80">
              {inn.runs}/{inn.wickets} ({inn.overs})
            </span>
          </button>
        ))}
      </div>

      {/* AI Innings Summary (G2) */}
      {summary && (
        <div className="card-surface-glow rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-sm font-bold text-emerald-300">
              <Sparkles className="w-4 h-4" />
              Innings {summary.inningsNumber} Summary & Highlights
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded bg-white/10 text-slate-300 font-semibold uppercase">
              {summary.isFallback ? 'Stats Summary' : 'Gemini AI'}
            </span>
          </div>
          <p className="text-sm text-slate-200">{summary.summary}</p>
          <ul className="space-y-1 text-xs text-slate-300 list-disc pl-5">
            {summary.highlights.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Batting Card */}
      <div className="card-surface rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">Batting — {current.battingTeam.name}</h3>
          <span className="text-xs font-mono-score text-slate-400">
            {current.runs}/{current.wickets} ({current.overs} ov)
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-white/10 bg-slate-950/30">
                <th className="text-left px-4 py-2.5 font-semibold">Batter</th>
                <th className="text-right px-3 py-2.5 font-semibold">R</th>
                <th className="text-right px-3 py-2.5 font-semibold">B</th>
                <th className="text-right px-3 py-2.5 font-semibold">4s</th>
                <th className="text-right px-3 py-2.5 font-semibold">6s</th>
                <th className="text-right px-4 py-2.5 font-semibold">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {current.batting.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-400 text-xs">
                    No batters have faced a delivery yet.
                  </td>
                </tr>
              ) : (
                current.batting.map((b) => (
                  <tr key={b.playerId} className={b.atCrease ? 'bg-emerald-500/[0.06]' : 'hover:bg-white/[0.02]'}>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-white flex items-center gap-1.5">
                        {b.name}
                        {b.onStrike && <span className="text-emerald-400 font-bold">*</span>}
                        {b.atCrease && (
                          <span className="text-[9px] px-1 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                            NOT OUT
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {b.isOut ? b.dismissal : b.atCrease ? 'batting' : 'not out'}
                      </div>
                    </td>
                    <td className="text-right px-3 py-2.5 font-mono-score font-bold text-white">{b.runs}</td>
                    <td className="text-right px-3 py-2.5 font-mono-score text-slate-300">{b.balls}</td>
                    <td className="text-right px-3 py-2.5 font-mono-score text-sky-300">{b.fours}</td>
                    <td className="text-right px-3 py-2.5 font-mono-score text-emerald-300">{b.sixes}</td>
                    <td className="text-right px-4 py-2.5 font-mono-score text-slate-300">{b.strikeRate.toFixed(1)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 border-t border-white/10 bg-slate-950/30 flex flex-wrap justify-between gap-2 text-xs text-slate-300">
          <span>
            Extras: <strong className="font-mono-score text-white">{current.extras.total}</strong> (w{' '}
            {current.extras.wides}, nb {current.extras.noBalls}, b {current.extras.byes}, lb {current.extras.legByes})
          </span>
          <span>
            Total: <strong className="font-mono-score text-emerald-300">{current.runs}/{current.wickets}</strong> in {current.overs} overs
          </span>
        </div>
      </div>

      {/* Bowling Card */}
      <div className="card-surface rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10">
          <h3 className="text-sm font-bold text-white">Bowling — {current.bowlingTeam.name}</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-white/10 bg-slate-950/30">
                <th className="text-left px-4 py-2.5 font-semibold">Bowler</th>
                <th className="text-right px-3 py-2.5 font-semibold">O</th>
                <th className="text-right px-3 py-2.5 font-semibold">M</th>
                <th className="text-right px-3 py-2.5 font-semibold">R</th>
                <th className="text-right px-3 py-2.5 font-semibold">W</th>
                <th className="text-right px-4 py-2.5 font-semibold">ECON</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {current.bowling.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-400 text-xs">
                    No overs bowled yet.
                  </td>
                </tr>
              ) : (
                current.bowling.map((bw) => (
                  <tr key={bw.playerId} className={bw.isCurrentBowler ? 'bg-sky-500/[0.06]' : 'hover:bg-white/[0.02]'}>
                    <td className="px-4 py-2.5 font-semibold text-white">
                      {bw.name}
                      {bw.isCurrentBowler && (
                        <span className="ml-2 text-[9px] px-1 py-0.5 rounded bg-sky-500/20 text-sky-300 font-bold">
                          BOWLING
                        </span>
                      )}
                    </td>
                    <td className="text-right px-3 py-2.5 font-mono-score text-slate-300">{bw.overs}</td>
                    <td className="text-right px-3 py-2.5 font-mono-score text-slate-400">{bw.maidens}</td>
                    <td className="text-right px-3 py-2.5 font-mono-score text-slate-200">{bw.runs}</td>
                    <td className="text-right px-3 py-2.5 font-mono-score font-bold text-rose-300">{bw.wickets}</td>
                    <td className="text-right px-4 py-2.5 font-mono-score text-emerald-300">{bw.economy.toFixed(2)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
