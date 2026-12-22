import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bot,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { useMatchRealtime } from '../context/MatchRealtimeContext';
import { ScoreboardHero } from '../components/ScoreboardHero';
import { BallFeed } from '../components/BallFeed';
import { MatchCharts } from '../components/MatchCharts';

export const HomePage: React.FC = () => {
  const {
    detail,
    balls,
    connectionState,
    lastSeq,
    replayedCount,
    loading,
    error,
    notificationsEnabled,
    toggleNotifications,
    refreshMatch,
  } = useMatchRealtime();

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Compact Hero Intro */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-emerald-300 text-xs font-semibold mb-3">
            <Zap className="w-3.5 h-3.5" />
            Sub-second WebSocket Cricket Engine
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Every Ball Live. <span className="text-emerald-400">Zero Missed Moments.</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-400 mt-1.5 max-w-2xl">
            Follow the always-live match centre with missed-ball replay, next-over predictions, AI-moderated fan chat,
            grounded ball-by-ball commentary, and Ask the Match.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link
            to="/matches/demo"
            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center gap-2 transition-colors shadow-lg shadow-emerald-500/20"
          >
            Open Match Centre
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/ask"
            className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-semibold text-sm flex items-center gap-2 transition-colors"
          >
            <Bot className="w-4 h-4 text-emerald-400" />
            Ask the Match
          </Link>
        </div>
      </div>

      {/* Featured Demo Match Live Scoreboard */}
      {loading && !detail ? (
        <div className="card-surface rounded-2xl p-10 text-center text-slate-400 animate-pulse">
          Connecting to live demo match scoreboard…
        </div>
      ) : error && !detail ? (
        <div className="card-surface rounded-2xl p-6 border-rose-500/40 text-center space-y-2">
          <p className="text-rose-300 font-semibold">{error}</p>
          <button
            type="button"
            onClick={() => void refreshMatch()}
            className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold"
          >
            Retry Connection
          </button>
        </div>
      ) : detail ? (
        <ScoreboardHero
          detail={detail}
          connectionState={connectionState}
          lastSeq={lastSeq}
          replayedCount={replayedCount}
          notificationsEnabled={notificationsEnabled}
          onToggleNotifications={() => void toggleNotifications()}
          onRefresh={() => void refreshMatch()}
        />
      ) : null}

      {/* Quick Feature Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { to: '/predictions', icon: Target, title: 'Predictions', desc: 'Pick next-over buckets for 10 pts', color: 'text-emerald-400 bg-emerald-500/15' },
          { to: '/leaderboard', icon: Trophy, title: 'Leaderboard', desc: 'Compete live with cricket fans', color: 'text-amber-400 bg-amber-500/15' },
          { to: '/chat', icon: MessageSquare, title: 'Fan Chat', desc: 'Real-time & AI-moderated room', color: 'text-sky-400 bg-sky-500/15' },
          { to: '/ask', icon: Bot, title: 'Ask the Match', desc: 'Grounded DB answers + voice', color: 'text-indigo-400 bg-indigo-500/15' },
        ].map(({ to, icon: Icon, title, desc, color }) => (
          <Link
            key={to}
            to={to}
            className="card-surface rounded-2xl p-4 hover:border-emerald-500/35 hover:-translate-y-0.5 transition-all group"
          >
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${color}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div className="font-bold text-white text-sm flex items-center justify-between">
              {title}
              <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-emerald-400 transition-colors" />
            </div>
            <p className="text-xs text-slate-400 mt-1">{desc}</p>
          </Link>
        ))}
      </div>

      {/* Live Feed Preview + Momentum Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              Latest Deliveries
            </h2>
            <Link to="/matches/demo" className="text-xs text-emerald-400 hover:underline font-semibold">
              Full feed →
            </Link>
          </div>
          <BallFeed balls={balls} matchId={detail?.match.id ?? 'demo'} maxItems={5} />
        </div>

        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-sky-400" />
              Live Match Momentum
            </h2>
            <span className="text-xs text-slate-400 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              PostgreSQL Authoritative
            </span>
          </div>
          <MatchCharts activeInnings={detail?.activeInnings ?? null} />
        </div>
      </div>
    </div>
  );
};
