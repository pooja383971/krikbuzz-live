export interface User {
  id: string;
  email: string;
  name: string;
  role: 'FAN' | 'ADMIN';
  createdAt: string;
  stats?: {
    totalPoints: number;
    totalPredictions: number;
    correctPredictions: number;
    chatMessagesSent: number;
  };
}

export interface TeamInfo {
  id: string;
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
}

export interface MatchSummaryItem {
  id: string;
  title: string;
  subtitle: string;
  venue: string;
  format: string;
  oversPerInnings: number;
  status: 'UPCOMING' | 'LIVE' | 'COMPLETED';
  isFeatured: boolean;
  simulatorEnabled: boolean;
  currentCycle: number;
  currentInningsNumber: number;
  lastSeq: number;
  targetScore: number | null;
  resultText: string | null;
  teamA: TeamInfo;
  teamB: TeamInfo;
  score: {
    inningsNumber: number;
    runs: number;
    wickets: number;
    legalBalls: number;
    overs: string;
    runRate: number;
    battingTeamId: string;
    battingTeam: string;
    battingTeamShort: string;
  } | null;
  inningsSummary: Array<{
    number: number;
    battingTeamShort: string;
    runs: number;
    wickets: number;
    overs: string;
    status: string;
  }>;
  firstInningsScore: string | null;
  secondInningsScore: string | null;
  startedAt: string | null;
}

export interface BattingLine {
  playerId: string;
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  dismissal: string | null;
  onStrike: boolean;
  atCrease: boolean;
}

export interface BowlingLine {
  playerId: string;
  name: string;
  legalBalls: number;
  overs: string;
  maidens: number;
  runs: number;
  wickets: number;
  economy: number;
  wides: number;
  noBalls: number;
  isCurrentBowler: boolean;
}

export interface OverSummary {
  overNumber: number;
  runs: number;
  wickets: number;
  legalBalls: number;
  isComplete: boolean;
  symbols: string[];
  bowlerName: string;
}

export interface InningsCard {
  inningsNumber: number;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
  battingTeam: { id: string; name: string; shortName: string };
  bowlingTeam: { id: string; name: string; shortName: string };
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  requiredRunRate: number | null;
  target: number | null;
  runsNeeded: number | null;
  ballsRemaining: number;
  extras: {
    total: number;
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
  };
  currentOverNumber: number;
  currentOverLegalBalls: number;
  nextOpenPredictionOver: number | null;
  batting: BattingLine[];
  bowling: BowlingLine[];
  recentOvers: OverSummary[];
}

export interface CommentaryInfo {
  text: string;
  isFallback: boolean;
  provider: string;
  model: string | null;
}

export interface BallEventRecord {
  id: string;
  matchId: string;
  cycle: number;
  inningsNumber: number;
  seq: number;
  overNumber: number;
  ballNumber: number;
  displayOver: string;
  legalBallIndex: number;
  isLegal: boolean;
  deliveryType: string;
  extraType: string;
  runsOffBat: number;
  extras: number;
  totalRuns: number;
  isWicket: boolean;
  wicketType: string | null;
  dismissedPlayerName: string | null;
  strikerName: string;
  nonStrikerName: string;
  bowlerName: string;
  description: string;
  scoreSnapshot: Record<string, unknown>;
  commentary: CommentaryInfo | null;
  createdAt: string;
}

export interface InningsSummaryRecord {
  inningsNumber: number;
  summary: string;
  highlights: string[];
  isFallback: boolean;
  provider: string;
  model: string | null;
  createdAt: string;
}

export interface MatchDetailResponse {
  match: {
    id: string;
    title: string;
    subtitle: string;
    venue: string;
    format: string;
    oversPerInnings: number;
    status: 'UPCOMING' | 'LIVE' | 'COMPLETED';
    currentCycle: number;
    currentInningsNumber: number;
    lastSeq: number;
    targetScore: number | null;
    resultText: string | null;
    tossWinnerId: string | null;
    tossDecision: string | null;
    teamA: TeamInfo;
    teamB: TeamInfo;
    startedAt: string | null;
  };
  activeInnings: InningsCard | null;
  innings: InningsCard[];
  recentBalls: BallEventRecord[];
  inningsSummaries: InningsSummaryRecord[];
  simulator: {
    matchId: string;
    running: boolean;
    intervalMs: number;
    lastTickAt: string | null;
    totalSimulatedBalls: number;
  };
  realtime: {
    connectedClients: number;
    redisEnabled: boolean;
    instanceId: string;
  };
  ai: {
    configured: boolean;
    model: string;
    mode: string;
  };
}

export interface PredictionRecord {
  id: string;
  matchId: string;
  innings: number;
  over: number;
  bucket: '0-5' | '6-10' | '11+';
  status: 'PENDING' | 'SCORED';
  actualRuns: number | null;
  actualBucket: string | null;
  points: number;
  isExact: boolean;
  lockedAt: string | null;
  scoredAt: string | null;
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  name: string;
  totalPoints: number;
  correctPredictions: number;
  adjacentPredictions: number;
  totalPredictions: number;
  scoredPredictions: number;
}

export interface ChatMessageItem {
  id: string;
  matchId: string;
  userId: string;
  username: string;
  text: string;
  moderationSource: string;
  createdAt: string;
}

export interface AskMatchResult {
  answer: string;
  grounded: boolean;
  provider: 'gemini' | 'fallback';
  model: string;
  matchId: string;
  asOfSeq: number;
}
