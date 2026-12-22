import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../api/client';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(email.trim(), password);
      navigate('/matches/demo');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-6 space-y-5">
      <div className="card-surface rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-1">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto mb-3">
            <LogIn className="w-6 h-6 text-emerald-400" />
          </div>
          <h1 className="text-2xl font-extrabold text-white">Welcome back</h1>
          <p className="text-xs text-slate-400">Sign in to predict overs, chat live, and track your rank.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="login-email" className="text-xs font-semibold text-slate-300">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="fan@krikbuzz.live"
              className="w-full bg-slate-900 border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="login-password" className="text-xs font-semibold text-slate-300">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-slate-900 border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400"
            />
          </div>

          {error && (
            <div role="alert" className="text-xs px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold text-sm transition-colors"
          >
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="text-center text-xs text-slate-400">
          New to Krikbuzz Live?{' '}
          <Link to="/register" className="text-emerald-400 font-semibold hover:underline">
            Create an account
          </Link>
        </p>
      </div>

      {/* Helpful dev-only demo login card */}
      <div className="card-surface rounded-xl p-4 text-xs text-slate-300 space-y-2">
        <div className="flex items-center gap-1.5 text-emerald-300 font-bold">
          <ShieldCheck className="w-4 h-4" />
          Demo Test Accounts (Seeded)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
          <button
            type="button"
            onClick={() => {
              setEmail('fan@krikbuzz.live');
              setPassword('FanPassword123!');
            }}
            className="text-left p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
          >
            <div className="font-bold text-white">Fan Role</div>
            <div className="text-slate-400">fan@krikbuzz.live</div>
            <div className="text-emerald-300 mt-0.5">Click to fill</div>
          </button>
          <button
            type="button"
            onClick={() => {
              setEmail('admin@krikbuzz.live');
              setPassword('AdminPassword123!');
            }}
            className="text-left p-2 rounded-lg bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/20 transition-colors"
          >
            <div className="font-bold text-amber-200">Admin Role</div>
            <div className="text-amber-100/70">admin@krikbuzz.live</div>
            <div className="text-amber-300 mt-0.5">Click to fill</div>
          </button>
        </div>
      </div>
    </div>
  );
};
