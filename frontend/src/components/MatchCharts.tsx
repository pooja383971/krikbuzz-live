import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { InningsCard } from '../types';

export const MatchCharts: React.FC<{ activeInnings: InningsCard | null }> = ({ activeInnings }) => {
  const overs = activeInnings?.recentOvers ?? [];

  if (overs.length === 0) {
    return (
      <div className="card-surface rounded-2xl p-8 text-center text-slate-400 text-sm">
        Charts will appear once overs are bowled.
      </div>
    );
  }

  let runningRuns = 0;
  let runningLegalBalls = 0;
  const data = overs.map((o) => {
    runningRuns += o.runs;
    runningLegalBalls += o.legalBalls;
    const crr = runningLegalBalls > 0 ? Number(((runningRuns * 6) / runningLegalBalls).toFixed(2)) : 0;
    return {
      over: `O${o.overNumber}`,
      runs: o.runs,
      wickets: o.wickets,
      cumulativeRuns: runningRuns,
      runRate: crr,
    };
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="card-surface rounded-2xl p-4">
        <h3 className="text-sm font-bold text-white mb-1">Runs Per Over</h3>
        <p className="text-xs text-slate-400 mb-3">{activeInnings?.battingTeam.name} scoring momentum</p>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
              <XAxis dataKey="over" stroke="#94A3B8" fontSize={11} />
              <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0F1E36',
                  border: '1px solid rgba(255,255,255,0.15)',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: '#F8FAFC',
                }}
              />
              <Bar dataKey="runs" fill="#10B981" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card-surface rounded-2xl p-4">
        <h3 className="text-sm font-bold text-white mb-1">Run Rate Progression</h3>
        <p className="text-xs text-slate-400 mb-3">Cumulative run rate across overs</p>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
              <XAxis dataKey="over" stroke="#94A3B8" fontSize={11} />
              <YAxis stroke="#94A3B8" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0F1E36',
                  border: '1px solid rgba(255,255,255,0.15)',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: '#F8FAFC',
                }}
              />
              <Line type="monotone" dataKey="runRate" stroke="#38BDF8" strokeWidth={2.5} dot={{ r: 3.5, fill: '#38BDF8' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
