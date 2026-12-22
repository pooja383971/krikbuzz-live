import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { BarChart3, Bot, ClipboardList, MessageSquare, Sparkles, Target } from 'lucide-react';
import { useMatchRealtime } from '../context/MatchRealtimeContext';
import { ScoreboardHero } from '../components/ScoreboardHero';
import { BallFeed } from '../components/BallFeed';
import { ScorecardTables } from '../components/ScorecardTables';
import { MatchCharts } from '../components/MatchCharts';
import { PredictionWidget } from '../components/PredictionWidget';
import { ChatWidget } from '../components/ChatWidget';
import { AskMatchWidget } from '../components/AskMatchWidget';

type LeftTab = 'commentary' | 'scorecard' | 'charts';
type RightTab = 'predict' | 'chat' | 'ask';

export const MatchCentrePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const targetId = id || 'demo';
  const {
    detail,
    balls,
    chatMessages,
    connectionState,
    lastSeq,
    replayedCount,
    loading,
    error,
    notificationsEnabled,
    toggleNotifications,
    refreshMatch,
    setMatchId,
    appendLocalChat,
  } = useMatchRealtime();

  const [leftTab, setLeftTab] = useState<LeftTab>('commentary');
  const [rightTab, setRightTab] = useState<RightTab>('predict');

  useEffect(() => {
    setMatchId(targetId);
  }, [targetId, setMatchId]);

  if (loading && !detail) {
    return (
      <div className="space-y-4">
        <div className="card-surface rounded-2xl h-64 animate-pulse" />
        <div className="card-surface rounded-2xl h-80 animate-pulse" />
      </div>
    );
  }

  if (error && !detail) {
    return (
      <div className="card-surface rounded-2xl p-8 text-center space-y-3 border-rose-500/40">
        <h2 className="text-lg font-bold text-rose-300">Unable to load match</h2>
        <p className="text-sm text-slate-400">{error}</p>
        <button
          type="button"
          onClick={() => void refreshMatch()}
          className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!detail) return null;

  return (
    <div className="space-y-6">
      <ScoreboardHero
        detail={detail}
        connectionState={connectionState}
        lastSeq={lastSeq}
        replayedCount={replayedCount}
        notificationsEnabled={notificationsEnabled}
        onToggleNotifications={() => void toggleNotifications()}
        onRefresh={() => void refreshMatch()}
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left column: Ball Feed / Scorecard / Charts */}
        <div className="xl:col-span-7 space-y-4">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Match view tabs">
            {[
              { id: 'commentary' as const, label: 'Ball-by-Ball & AI', icon: Sparkles },
              { id: 'scorecard' as const, label: 'Scorecard', icon: ClipboardList },
              { id: 'charts' as const, label: 'Charts', icon: BarChart3 },
            ].map(({ id: tabId, label, icon: Icon }) => (
              <button
                key={tabId}
                type="button"
                role="tab"
                aria-selected={leftTab === tabId}
                onClick={() => setLeftTab(tabId)}
                className={`px-3.5 py-2 rounded-xl text-sm font-semibold border flex items-center gap-1.5 transition-colors ${
                  leftTab === tabId
                    ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>

          {leftTab === 'commentary' && <BallFeed balls={balls} matchId={detail.match.id} maxItems={30} />}
          {leftTab === 'scorecard' && (
            <ScorecardTables innings={detail.innings} summaries={detail.inningsSummaries} />
          )}
          {leftTab === 'charts' && <MatchCharts activeInnings={detail.activeInnings} />}
        </div>

        {/* Right column: Interactive Fan Engagement */}
        <div className="xl:col-span-5 space-y-4 xl:sticky xl:top-20">
          <div className="grid grid-cols-3 gap-1.5 bg-slate-950/60 p-1 rounded-xl border border-white/10" role="tablist" aria-label="Fan engagement tabs">
            {[
              { id: 'predict' as const, label: 'Predict', icon: Target },
              { id: 'chat' as const, label: 'Fan Chat', icon: MessageSquare },
              { id: 'ask' as const, label: 'Ask AI', icon: Bot },
            ].map(({ id: tabId, label, icon: Icon }) => (
              <button
                key={tabId}
                type="button"
                role="tab"
                aria-selected={rightTab === tabId}
                onClick={() => setRightTab(tabId)}
                className={`py-2 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  rightTab === tabId
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          {rightTab === 'predict' && <PredictionWidget detail={detail} matchId={detail.match.id} />}
          {rightTab === 'chat' && (
            <ChatWidget matchId={detail.match.id} messages={chatMessages} onSent={appendLocalChat} />
          )}
          {rightTab === 'ask' && <AskMatchWidget matchId={detail.match.id} />}
        </div>
      </div>
    </div>
  );
};
