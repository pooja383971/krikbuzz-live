import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bot,
  Home,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Shield,
  Target,
  Trophy,
  User as UserIcon,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useMatchRealtime } from '../context/MatchRealtimeContext';

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/matches', label: 'Live Matches', icon: Activity },
  { to: '/predictions', label: 'Predictions', icon: Target },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/chat', label: 'Fan Chat', icon: MessageSquare },
  { to: '/ask', label: 'Ask Match', icon: Bot },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const { connectionState, lastSeq, isOfflineSnapshot } = useMatchRealtime();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const statusMeta =
    connectionState === 'connected'
      ? { label: 'LIVE', dot: 'bg-emerald-400 animate-pulse-live', text: 'text-emerald-300', border: 'border-emerald-500/30 bg-emerald-500/10' }
      : connectionState === 'reconnecting'
        ? { label: 'SYNCING', dot: 'bg-amber-400 animate-pulse', text: 'text-amber-300', border: 'border-amber-500/30 bg-amber-500/10' }
        : { label: 'OFFLINE', dot: 'bg-rose-400', text: 'text-rose-300', border: 'border-rose-500/30 bg-rose-500/10' };

  return (
    <div className="min-h-screen flex flex-col text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-emerald-500 focus:text-slate-950 focus:font-semibold"
      >
        Skip to main content
      </a>

      {/* Sticky Top Header */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#071120]/90 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <Link
            to="/"
            className="flex items-center gap-2.5 group shrink-0"
            aria-label="Krikbuzz Live Home"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition-transform">
              <Activity className="w-5 h-5 text-slate-950 stroke-[2.5]" />
            </div>
            <div className="leading-tight">
              <div className="font-extrabold tracking-tight text-base text-white flex items-center gap-1.5">
                Krikbuzz <span className="text-emerald-400">Live</span>
              </div>
              <div className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                AI Match Centre
              </div>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-1.5 transition-colors ${
                    isActive
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25'
                      : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                {label}
              </NavLink>
            ))}
            {user?.role === 'ADMIN' && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-1.5 transition-colors ${
                    isActive
                      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                      : 'text-amber-300/80 hover:text-amber-200 hover:bg-amber-500/10 border border-transparent'
                  }`
                }
              >
                <Shield className="w-4 h-4" />
                Admin
              </NavLink>
            )}
          </nav>

          {/* Right controls */}
          <div className="flex items-center gap-2">
            {/* Connection Status Pill */}
            <div
              className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold ${statusMeta.border} ${statusMeta.text}`}
              title={`WebSocket status: ${connectionState} (seq #${lastSeq})`}
              role="status"
              aria-live="polite"
            >
              {connectionState === 'connected' ? (
                <Wifi className="w-3.5 h-3.5" />
              ) : (
                <WifiOff className="w-3.5 h-3.5" />
              )}
              <span>{statusMeta.label}</span>
              <span className="font-mono-score opacity-80">#{lastSeq}</span>
            </div>

            {user ? (
              <div className="hidden md:flex items-center gap-1.5">
                <Link
                  to="/profile"
                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-white flex items-center gap-2 transition-colors"
                >
                  <UserIcon className="w-4 h-4 text-emerald-400" />
                  <span className="max-w-[110px] truncate">{user.name}</span>
                  {user.role === 'ADMIN' && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                      ADMIN
                    </span>
                  )}
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    navigate('/');
                  }}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
                  title="Log out"
                  aria-label="Log out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="hidden md:flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-3 py-1.5 rounded-lg text-sm font-medium text-slate-200 hover:text-white hover:bg-white/5 transition-colors flex items-center gap-1.5"
                >
                  <LogIn className="w-4 h-4" />
                  Login
                </Link>
                <Link
                  to="/register"
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold transition-colors shadow-lg shadow-emerald-500/20"
                >
                  Register
                </Link>
              </div>
            )}

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              className="lg:hidden p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileOpen && (
          <nav
            className="lg:hidden border-t border-white/10 bg-[#081326] px-4 py-3 space-y-1"
            aria-label="Mobile navigation"
          >
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium ${
                    isActive
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                {label}
              </NavLink>
            ))}
            {user?.role === 'ADMIN' && (
              <NavLink
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-amber-300 hover:bg-amber-500/10"
              >
                <Shield className="w-4 h-4" />
                Admin Dashboard
              </NavLink>
            )}
            <div className="pt-2 mt-2 border-t border-white/10 flex flex-col gap-2">
              {user ? (
                <>
                  <Link
                    to="/profile"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5 text-sm font-medium text-white"
                  >
                    <UserIcon className="w-4 h-4 text-emerald-400" />
                    {user.name} ({user.role})
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMobileOpen(false);
                      navigate('/');
                    }}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-rose-300 hover:bg-rose-500/10"
                  >
                    <LogOut className="w-4 h-4" />
                    Log out
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="text-center py-2 rounded-lg bg-white/5 border border-white/10 text-sm font-medium text-white"
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="text-center py-2 rounded-lg bg-emerald-500 text-slate-950 text-sm font-bold"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </nav>
        )}
      </header>

      {/* Offline Banner */}
      {isOfflineSnapshot && (
        <div
          className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-center text-xs sm:text-sm text-amber-200 font-medium"
          role="alert"
        >
          Offline Mode: Showing your last cached scorecard. Live updates will resume automatically when reconnected.
        </div>
      )}

      {/* Main Content */}
      <main id="main-content" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 pb-24 lg:pb-10">
        {children}
      </main>

      {/* Footer */}
      <footer className="hidden lg:block border-t border-white/10 bg-[#060E1C]/80 py-6 mt-auto">
        <div className="max-w-7xl mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-200">Krikbuzz Live</span>
            <span>·</span>
            <span>AI-Powered Real-Time Cricket Match Centre</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/matches/demo" className="hover:text-emerald-400 transition-colors">Demo Match</Link>
            <Link to="/predictions" className="hover:text-emerald-400 transition-colors">Predictions</Link>
            <Link to="/leaderboard" className="hover:text-emerald-400 transition-colors">Leaderboard</Link>
            <Link to="/ask" className="hover:text-emerald-400 transition-colors">Ask the Match</Link>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-white/10 bg-[#071120]/95 backdrop-blur-xl grid grid-cols-5 h-16"
        aria-label="Quick navigation"
      >
        {[
          { to: '/', label: 'Home', icon: Home, end: true },
          { to: '/matches/demo', label: 'Live', icon: Activity },
          { to: '/predictions', label: 'Predict', icon: Target },
          { to: '/chat', label: 'Chat', icon: MessageSquare },
          { to: '/ask', label: 'Ask AI', icon: Bot },
        ].map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors ${
                isActive ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
              }`
            }
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
};
