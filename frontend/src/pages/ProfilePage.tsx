import React, { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, MessageSquare, Shield, Target, Trophy, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const ProfilePage: React.FC = () => {
  const { user, loading, logout, refreshProfile } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) void refreshProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return <div className="max-w-xl mx-auto card-surface rounded-2xl h-48 animate-pulse" />;
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto card-surface rounded-2xl p-8 text-center space-y-4">
        <UserIcon className="w-10 h-10 text-slate-500 mx-auto" />
        <h1 className="text-xl font-bold text-white">Not signed in</h1>
        <p className="text-sm text-slate-400">Log in or register to view your cricket stats and prediction history.</p>
        <div className="flex justify-center gap-2">
          <Link to="/login" className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm">
            Login
          </Link>
          <Link to="/register" className="px-4 py-2 rounded-xl bg-white/10 text-white font-semibold text-sm">
            Register
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="card-surface-glow rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
            <UserIcon className="w-7 h-7 text-emerald-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold text-white">{user.name}</h1>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                  user.role === 'ADMIN'
                    ? 'bg-amber-500/20 border-amber-500/40 text-amber-200'
                    : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                }`}
              >
                {user.role}
              </span>
            </div>
            <p className="text-sm text-slate-400">{user.email}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            logout();
            navigate('/');
          }}
          className="px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-200 text-xs font-bold flex items-center gap-1.5"
        >
          <LogOut className="w-4 h-4" />
          Logout
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Points', value: user.stats?.totalPoints ?? 0, icon: Trophy, color: 'text-amber-300' },
          { label: 'Predictions', value: user.stats?.totalPredictions ?? 0, icon: Target, color: 'text-emerald-300' },
          { label: 'Exact Hits', value: user.stats?.correctPredictions ?? 0, icon: Trophy, color: 'text-sky-300' },
          { label: 'Chats Sent', value: user.stats?.chatMessagesSent ?? 0, icon: MessageSquare, color: 'text-indigo-300' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="card-surface rounded-xl p-4 text-center">
            <Icon className={`w-4 h-4 mx-auto mb-1.5 ${color}`} />
            <div className="font-mono-score text-2xl font-extrabold text-white">{value}</div>
            <div className="text-[11px] text-slate-400">{label}</div>
          </div>
        ))}
      </div>

      {user.role === 'ADMIN' && (
        <Link
          to="/admin"
          className="card-surface rounded-xl p-4 flex items-center justify-between hover:border-amber-500/40 transition-colors"
        >
          <div className="flex items-center gap-3">
            <Shield className="w-5 h-5 text-amber-400" />
            <div>
              <div className="font-bold text-white text-sm">Open Admin Simulation Console</div>
              <div className="text-xs text-slate-400">Start, stop, step, or inject deliveries for match demo</div>
            </div>
          </div>
          <span className="text-xs text-amber-300 font-bold">Manage →</span>
        </Link>
      )}
    </div>
  );
};
