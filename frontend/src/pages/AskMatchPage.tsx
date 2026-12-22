import React from 'react';
import { useMatchRealtime } from '../context/MatchRealtimeContext';
import { AskMatchWidget } from '../components/AskMatchWidget';

export const AskMatchPage: React.FC = () => {
  const { matchId, detail } = useMatchRealtime();

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Ask the Match</h1>
        <p className="text-sm text-slate-400 mt-1">
          Ask natural-language questions (or use the microphone button!) about{' '}
          <strong className="text-slate-200">{detail?.match.title ?? 'the live match'}</strong>. Answers are strictly
          derived from PostgreSQL records.
        </p>
      </div>
      <AskMatchWidget matchId={matchId} tall />
    </div>
  );
};
