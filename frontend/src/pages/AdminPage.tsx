import React, { useCallback, useEffect, useState } from 'react';
import { Activity, Play, RotateCcw, Shield, Square, Zap } from 'lucide-react';
import { ApiError, apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

interface StatusSnapshot {
  status: string;
  database: string;
  simulator: { matchId: string; running: boolean; intervalMs: number; lastTickAt: string | null; totalSimulatedBalls: number };
  realtime: { connectedClients: number; redisEnabled: boolean; instanceId: string };
  ai: { configured: boolean; model: string; mode: string };
}

const DELIVERY_OPTIONS = ['DOT', 'SINGLE', 'TWO', 'FOUR', 'SIX', 'WICKET', 'WIDE', 'NO_BALL', 'BYE', 'LEG_BYE'];

export const AdminPage: React.FC = () => {
  const { user } = useAuth();
  const [status, setStatus] = useState<StatusSnapshot | null>(null);
  const [selectedDelivery, setSelectedDelivery] = useState<string>('FOUR');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const data = await apiRequest<StatusSnapshot>('/api/status', { token: null });
      setStatus(data);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadStatus();
    const t = window.setInterval(() => void loadStatus(), 4000);
    return () => window.clearInterval(t);
  }, [loadStatus]);

  const triggerSim = async (action: 'start' | 'stop' | 'step' | 'reset', deliveryType?: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ status: string }>('/api/matches/demo/simulate', {
        method: 'POST',
        body: JSON.stringify(deliveryType ? { action, deliveryType } : { action }),
      });
      setFeedback({ type: 'ok', text: `Action "${res.status}" completed successfully.` });
      await loadStatus();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? `${err.status}: ${err.message}` : 'Admin command failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  if (!user || user.role !== 'ADMIN') {
    return (
      <div className="max-w-lg mx-auto card-surface rounded-2xl p-8 text-center space-y-3 border-amber-500/30">
        <Shield className="w-10 h-10 text-amber-400 mx-auto" />
        <h1 className="text-xl font-bold text-white">Admin Access Required</h1>
        <p className="text-sm text-slate-400">
          Simulator controls are strictly enforced on the backend (`POST /api/matches/:id/simulate` requires ADMIN role).
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
          <Shield className="w-7 h-7 text-amber-400" />
          Admin Simulation & Telemetry
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Control the always-live <code className="text-emerald-300">demo</code> match simulator and inspect system health.
        </p>
      </div>

      {/* System Metrics */}
      {status && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="card-surface rounded-xl p-4">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Database</div>
            <div className="text-lg font-bold text-emerald-300 mt-1 capitalize">{status.database}</div>
          </div>
          <div className="card-surface rounded-xl p-4">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">WS Clients</div>
            <div className="font-mono-score text-lg font-bold text-sky-300 mt-1">{status.realtime.connectedClients}</div>
          </div>
          <div className="card-surface rounded-xl p-4">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Simulator</div>
            <div className={`text-lg font-bold mt-1 ${status.simulator.running ? 'text-emerald-300' : 'text-amber-300'}`}>
              {status.simulator.running ? 'Running' : 'Paused'}
            </div>
          </div>
          <div className="card-surface rounded-xl p-4">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">AI Mode</div>
            <div className="text-lg font-bold text-indigo-300 mt-1 uppercase">{status.ai.mode}</div>
          </div>
        </div>
      )}

      {/* Simulator Controls */}
      <div className="card-surface rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-400" />
            Demo Match Controls
          </h2>
          {status && (
            <span className="text-xs font-mono-score text-slate-400">
              Interval: {status.simulator.intervalMs}ms · Simulated: {status.simulator.totalSimulatedBalls}
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => void triggerSim('start')}
            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-sm flex items-center gap-1.5"
          >
            <Play className="w-4 h-4" /> Start Loop
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void triggerSim('stop')}
            className="px-4 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 font-bold text-sm flex items-center gap-1.5"
          >
            <Square className="w-4 h-4" /> Stop Loop
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void triggerSim('step')}
            className="px-4 py-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-200 font-bold text-sm flex items-center gap-1.5"
          >
            <Zap className="w-4 h-4" /> Step 1 Random Ball
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void triggerSim('reset')}
            className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 font-semibold text-sm flex items-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" /> Start New Cycle
          </button>
        </div>

        <div className="pt-4 border-t border-white/10 flex flex-wrap items-center gap-3">
          <label htmlFor="delivery-select" className="text-xs font-semibold text-slate-300">
            Inject specific delivery:
          </label>
          <select
            id="delivery-select"
            value={selectedDelivery}
            onChange={(e) => setSelectedDelivery(e.target.value)}
            className="bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
          >
            {DELIVERY_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
          <button
            type="button"
            disabled={busy}
            onClick={() => void triggerSim('step', selectedDelivery)}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
          >
            Send {selectedDelivery}
          </button>
        </div>

        {feedback && (
          <div
            role="status"
            className={`text-xs px-3 py-2 rounded-lg border ${
              feedback.type === 'ok'
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-200'
                : 'bg-rose-500/15 border-rose-500/30 text-rose-200'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>

      {status && (
        <div className="card-surface rounded-2xl p-5 text-xs text-slate-300 space-y-1.5">
          <div className="font-bold text-white text-sm mb-2">Infrastructure Notes</div>
          <div>Redis Pub/Sub (G1): <strong className={status.realtime.redisEnabled ? 'text-emerald-300' : 'text-slate-400'}>{status.realtime.redisEnabled ? 'Connected (multi-instance)' : 'Disabled (single-instance mode)'}</strong></div>
          <div>Gemini Model: <strong className="font-mono-score text-white">{status.ai.model}</strong> ({status.ai.configured ? 'Live API key active' : 'Deterministic fallback active — set GEMINI_API_KEY on backend to enable live LLM'})</div>
          <div>Instance ID: <strong className="font-mono-score text-slate-400">{status.realtime.instanceId}</strong></div>
        </div>
      )}
    </div>
  );
};
