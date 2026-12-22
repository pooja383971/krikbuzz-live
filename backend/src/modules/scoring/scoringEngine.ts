export type DeliveryTypeValue =
  | 'DOT'
  | 'SINGLE'
  | 'TWO'
  | 'THREE'
  | 'FOUR'
  | 'SIX'
  | 'WICKET'
  | 'WIDE'
  | 'NO_BALL'
  | 'BYE'
  | 'LEG_BYE';

export type ExtraTypeValue = 'NONE' | 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE';
export type PredictionBucket = '0-5' | '6-10' | '11+';

export const PREDICTION_BUCKETS: PredictionBucket[] = ['0-5', '6-10', '11+'];

export interface ScoringBallInput {
  seq?: number;
  inningsNumber: number;
  overNumber: number; // 1-indexed
  ballNumber: number; // 1..6 legal count within over
  isLegal: boolean;
  deliveryType: DeliveryTypeValue;
  extraType: ExtraTypeValue;
  runsOffBat: number;
  extras: number;
  totalRuns: number;
  isWicket: boolean;
  wicketType?: string | null;
  dismissedPlayerId?: string | null;
  dismissedPlayerName?: string | null;
  strikerId: string;
  strikerName: string;
  nonStrikerId: string;
  nonStrikerName: string;
  bowlerId: string;
  bowlerName: string;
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

export interface ScoreSummary {
  inningsNumber: number;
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
  batting: BattingLine[];
  bowling: BowlingLine[];
  recentOvers: OverSummary[];
}

export interface DeliveryOutcome {
  deliveryType: DeliveryTypeValue;
  extraType: ExtraTypeValue;
  isLegal: boolean;
  runsOffBat: number;
  extras: number;
  totalRuns: number;
  isWicket: boolean;
  wicketType: string | null;
}

/**
 * Pure helper: formats legal deliveries as cricket over notation.
 * Examples: 0 -> "0.0", 5 -> "0.5", 6 -> "1.0", 7 -> "1.1", 120 -> "20.0".
 */
export function formatOvers(legalBalls: number): string {
  const safeBalls = Math.max(0, Math.floor(legalBalls));
  const completedOvers = Math.floor(safeBalls / 6);
  const ballsInOver = safeBalls % 6;
  return `${completedOvers}.${ballsInOver}`;
}

/**
 * Pure helper: calculates run rate strictly from legal deliveries.
 */
export function calculateRunRate(runs: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  return Number(((runs * 6) / legalBalls).toFixed(2));
}

/**
 * Pure helper: calculates required run rate for a chase.
 */
export function calculateRequiredRunRate(
  target: number | null,
  runs: number,
  legalBalls: number,
  oversPerInnings: number,
): number | null {
  if (target === null) return null;
  const runsNeeded = target - runs;
  if (runsNeeded <= 0) return 0;
  const ballsRemaining = Math.max(0, oversPerInnings * 6 - legalBalls);
  if (ballsRemaining === 0) return null;
  return Number(((runsNeeded * 6) / ballsRemaining).toFixed(2));
}

/**
 * Determines whether a delivery type counts as a legal ball toward the 6-ball over.
 * Wides and no-balls do NOT increment the legal-ball count.
 */
export function isLegalDelivery(deliveryType: DeliveryTypeValue): boolean {
  return deliveryType !== 'WIDE' && deliveryType !== 'NO_BALL';
}

/**
 * Builds canonical run/extra/legality values from a delivery event.
 */
export function resolveDeliveryOutcome(
  deliveryType: DeliveryTypeValue,
  options?: { extraRuns?: number; wicketType?: string; batRunsOnNoBall?: number },
): DeliveryOutcome {
  switch (deliveryType) {
    case 'DOT':
      return { deliveryType, extraType: 'NONE', isLegal: true, runsOffBat: 0, extras: 0, totalRuns: 0, isWicket: false, wicketType: null };
    case 'SINGLE':
      return { deliveryType, extraType: 'NONE', isLegal: true, runsOffBat: 1, extras: 0, totalRuns: 1, isWicket: false, wicketType: null };
    case 'TWO':
      return { deliveryType, extraType: 'NONE', isLegal: true, runsOffBat: 2, extras: 0, totalRuns: 2, isWicket: false, wicketType: null };
    case 'THREE':
      return { deliveryType, extraType: 'NONE', isLegal: true, runsOffBat: 3, extras: 0, totalRuns: 3, isWicket: false, wicketType: null };
    case 'FOUR':
      return { deliveryType, extraType: 'NONE', isLegal: true, runsOffBat: 4, extras: 0, totalRuns: 4, isWicket: false, wicketType: null };
    case 'SIX':
      return { deliveryType, extraType: 'NONE', isLegal: true, runsOffBat: 6, extras: 0, totalRuns: 6, isWicket: false, wicketType: null };
    case 'WICKET':
      return {
        deliveryType,
        extraType: 'NONE',
        isLegal: true,
        runsOffBat: 0,
        extras: 0,
        totalRuns: 0,
        isWicket: true,
        wicketType: options?.wicketType ?? 'caught',
      };
    case 'WIDE': {
      const extras = Math.max(1, options?.extraRuns ?? 1);
      return { deliveryType, extraType: 'WIDE', isLegal: false, runsOffBat: 0, extras, totalRuns: extras, isWicket: false, wicketType: null };
    }
    case 'NO_BALL': {
      const batRuns = Math.max(0, options?.batRunsOnNoBall ?? 0);
      const extras = 1;
      return { deliveryType, extraType: 'NO_BALL', isLegal: false, runsOffBat: batRuns, extras, totalRuns: extras + batRuns, isWicket: false, wicketType: null };
    }
    case 'BYE': {
      const extras = Math.max(1, options?.extraRuns ?? 1);
      return { deliveryType, extraType: 'BYE', isLegal: true, runsOffBat: 0, extras, totalRuns: extras, isWicket: false, wicketType: null };
    }
    case 'LEG_BYE': {
      const extras = Math.max(1, options?.extraRuns ?? 1);
      return { deliveryType, extraType: 'LEG_BYE', isLegal: true, runsOffBat: 0, extras, totalRuns: extras, isWicket: false, wicketType: null };
    }
  }
}

/**
 * Formats a compact symbol for the recent overs strip (e.g. "0", "4", "6", "W", "Wd", "1nb", "1b", "2lb").
 */
export function formatBallSymbol(ball: Pick<ScoringBallInput, 'deliveryType' | 'extraType' | 'runsOffBat' | 'extras' | 'totalRuns' | 'isWicket'>): string {
  if (ball.isWicket) return 'W';
  if (ball.extraType === 'WIDE') return ball.extras > 1 ? `${ball.extras}Wd` : 'Wd';
  if (ball.extraType === 'NO_BALL') return ball.runsOffBat > 0 ? `${ball.totalRuns}Nb` : 'Nb';
  if (ball.extraType === 'BYE') return `${ball.extras}B`;
  if (ball.extraType === 'LEG_BYE') return `${ball.extras}Lb`;
  return String(ball.runsOffBat);
}

/**
 * Maps actual runs in an over to the official prediction bucket.
 */
export function getRunsBucket(runs: number): PredictionBucket {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

/**
 * Official prediction scoring rules:
 * - Exact bucket: 10 points
 * - Adjacent bucket: 3 points
 * - Non-adjacent bucket: 0 points
 */
export function scorePrediction(predicted: PredictionBucket, actualRuns: number): {
  actualBucket: PredictionBucket;
  points: number;
  isExact: boolean;
} {
  const actualBucket = getRunsBucket(actualRuns);
  const predictedIdx = PREDICTION_BUCKETS.indexOf(predicted);
  const actualIdx = PREDICTION_BUCKETS.indexOf(actualBucket);
  const distance = Math.abs(predictedIdx - actualIdx);

  if (distance === 0) {
    return { actualBucket, points: 10, isExact: true };
  }
  if (distance === 1) {
    return { actualBucket, points: 3, isExact: false };
  }
  return { actualBucket, points: 0, isExact: false };
}

/**
 * Computes the authoritative scoreboard, batting card, bowling card, and over breakdown
 * exclusively from persisted deliveries in an innings.
 */
export function computeInningsScorecard(params: {
  inningsNumber: number;
  balls: ScoringBallInput[];
  oversPerInnings: number;
  target: number | null;
  activeStrikerId?: string | null;
  activeNonStrikerId?: string | null;
  activeBowlerId?: string | null;
}): ScoreSummary {
  const { inningsNumber, balls, oversPerInnings, target } = params;

  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  let wides = 0;
  let noBalls = 0;
  let byes = 0;
  let legByes = 0;

  const battersMap = new Map<string, BattingLine>();
  const bowlersMap = new Map<string, BowlingLine>();
  const oversMap = new Map<number, {
    overNumber: number;
    runs: number;
    wickets: number;
    legalBalls: number;
    symbols: string[];
    bowlerName: string;
    bowlerId: string;
  }>();

  const ensureBatter = (id: string, name: string): BattingLine => {
    let line = battersMap.get(id);
    if (!line) {
      line = {
        playerId: id,
        name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        isOut: false,
        dismissal: null,
        onStrike: false,
        atCrease: false,
      };
      battersMap.set(id, line);
    }
    return line;
  };

  const ensureBowler = (id: string, name: string): BowlingLine => {
    let line = bowlersMap.get(id);
    if (!line) {
      line = {
        playerId: id,
        name,
        legalBalls: 0,
        overs: '0.0',
        maidens: 0,
        runs: 0,
        wickets: 0,
        economy: 0,
        wides: 0,
        noBalls: 0,
        isCurrentBowler: false,
      };
      bowlersMap.set(id, line);
    }
    return line;
  };

  for (const ball of balls) {
    runs += ball.totalRuns;
    if (ball.isWicket) wickets += 1;
    if (ball.isLegal) legalBalls += 1;

    if (ball.extraType === 'WIDE') wides += ball.extras;
    if (ball.extraType === 'NO_BALL') noBalls += ball.extras;
    if (ball.extraType === 'BYE') byes += ball.extras;
    if (ball.extraType === 'LEG_BYE') legByes += ball.extras;

    // Batting figures
    const striker = ensureBatter(ball.strikerId, ball.strikerName);
    ensureBatter(ball.nonStrikerId, ball.nonStrikerName);

    // Wides do not count as a ball faced by the batter; legal deliveries and no-balls do.
    if (ball.extraType !== 'WIDE') {
      striker.balls += 1;
    }
    striker.runs += ball.runsOffBat;
    if (ball.runsOffBat === 4) striker.fours += 1;
    if (ball.runsOffBat === 6) striker.sixes += 1;
    striker.strikeRate = striker.balls > 0 ? Number(((striker.runs * 100) / striker.balls).toFixed(1)) : 0;

    if (ball.isWicket) {
      const dismissedId = ball.dismissedPlayerId ?? ball.strikerId;
      const dismissedName = ball.dismissedPlayerName ?? ball.strikerName;
      const dismissed = ensureBatter(dismissedId, dismissedName);
      dismissed.isOut = true;
      dismissed.dismissal = `${ball.wicketType ?? 'out'} b ${ball.bowlerName}`;
      dismissed.atCrease = false;
      dismissed.onStrike = false;
    }

    // Bowling figures
    const bowler = ensureBowler(ball.bowlerId, ball.bowlerName);
    if (ball.isLegal) bowler.legalBalls += 1;
    // Byes & leg-byes are NOT charged to the bowler
    const bowlerRuns =
      ball.extraType === 'BYE' || ball.extraType === 'LEG_BYE' ? 0 : ball.totalRuns;
    bowler.runs += bowlerRuns;
    if (ball.extraType === 'WIDE') bowler.wides += ball.extras;
    if (ball.extraType === 'NO_BALL') bowler.noBalls += ball.extras;
    if (ball.isWicket && ball.wicketType !== 'run out') {
      bowler.wickets += 1;
    }
    bowler.overs = formatOvers(bowler.legalBalls);
    bowler.economy = calculateRunRate(bowler.runs, bowler.legalBalls);

    // Over breakdown
    let overEntry = oversMap.get(ball.overNumber);
    if (!overEntry) {
      overEntry = {
        overNumber: ball.overNumber,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        symbols: [],
        bowlerName: ball.bowlerName,
        bowlerId: ball.bowlerId,
      };
      oversMap.set(ball.overNumber, overEntry);
    }
    overEntry.runs += ball.totalRuns;
    if (ball.isWicket) overEntry.wickets += 1;
    if (ball.isLegal) overEntry.legalBalls += 1;
    overEntry.symbols.push(formatBallSymbol(ball));
  }

  // Maiden overs calculation
  for (const over of oversMap.values()) {
    if (over.legalBalls === 6 && over.runs === 0) {
      const bowler = bowlersMap.get(over.bowlerId);
      if (bowler) bowler.maidens += 1;
    }
  }

  // Mark active crease players & current bowler
  const lastBall = balls[balls.length - 1];
  const strikerId = params.activeStrikerId ?? lastBall?.strikerId ?? null;
  const nonStrikerId = params.activeNonStrikerId ?? lastBall?.nonStrikerId ?? null;
  const bowlerId = params.activeBowlerId ?? lastBall?.bowlerId ?? null;

  for (const batter of battersMap.values()) {
    if (!batter.isOut && (batter.playerId === strikerId || batter.playerId === nonStrikerId)) {
      batter.atCrease = true;
      batter.onStrike = batter.playerId === strikerId;
    }
  }

  for (const bowler of bowlersMap.values()) {
    bowler.isCurrentBowler = bowler.playerId === bowlerId;
  }

  const maxBalls = oversPerInnings * 6;
  const ballsRemaining = Math.max(0, maxBalls - legalBalls);
  const currentOverNumber = Math.floor(legalBalls / 6) + 1;
  const currentOverLegalBalls = legalBalls % 6;

  const recentOvers: OverSummary[] = Array.from(oversMap.values())
    .sort((a, b) => a.overNumber - b.overNumber)
    .map((o) => ({
      overNumber: o.overNumber,
      runs: o.runs,
      wickets: o.wickets,
      legalBalls: o.legalBalls,
      isComplete: o.legalBalls >= 6,
      symbols: o.symbols,
      bowlerName: o.bowlerName,
    }));

  return {
    inningsNumber,
    runs,
    wickets,
    legalBalls,
    overs: formatOvers(legalBalls),
    runRate: calculateRunRate(runs, legalBalls),
    requiredRunRate: calculateRequiredRunRate(target, runs, legalBalls, oversPerInnings),
    target,
    runsNeeded: target !== null ? Math.max(0, target - runs) : null,
    ballsRemaining,
    extras: {
      total: wides + noBalls + byes + legByes,
      wides,
      noBalls,
      byes,
      legByes,
    },
    currentOverNumber,
    currentOverLegalBalls,
    batting: Array.from(battersMap.values()),
    bowling: Array.from(bowlersMap.values()),
    recentOvers,
  };
}

export interface RosterPlayer {
  id: string;
  name: string;
  role: string;
  battingOrder: number;
}

export interface NextCreaseState {
  striker: RosterPlayer;
  nonStriker: RosterPlayer;
  bowler: RosterPlayer;
  overNumber: number; // 1-indexed over for the UPCOMING delivery
  ballNumber: number; // 1..6 legal slot if this delivery is legal
  legalBallsBefore: number;
  lastBowlerId: string | null;
}

/**
 * Deterministically reconstructs who is on strike, non-striker, and bowling for the next ball
 * from persisted innings deliveries. Ensures restart resilience!
 */
export function deriveNextCreaseState(
  balls: ScoringBallInput[],
  battingRoster: RosterPlayer[],
  bowlingRoster: RosterPlayer[],
): NextCreaseState {
  const orderedBatters = [...battingRoster].sort((a, b) => a.battingOrder - b.battingOrder);
  const bowlers = bowlingRoster.filter((p) => p.role === 'BOWLER' || p.role === 'ALL_ROUNDER');
  const bowlingPool = bowlers.length >= 2 ? bowlers : [...bowlingRoster].reverse();

  let striker = orderedBatters[0];
  let nonStriker = orderedBatters[1];
  let nextBatterIdx = 2;
  let legalBalls = 0;
  let lastBowlerId: string | null = null;
  let activeBowler: RosterPlayer = bowlingPool[0];

  for (const ball of balls) {
    const foundStriker = orderedBatters.find((p) => p.id === ball.strikerId);
    const foundNonStriker = orderedBatters.find((p) => p.id === ball.nonStrikerId);
    const foundBowler = bowlingPool.find((p) => p.id === ball.bowlerId);

    if (foundStriker) striker = foundStriker;
    if (foundNonStriker) nonStriker = foundNonStriker;
    if (foundBowler) activeBowler = foundBowler;

    // Handle wicket: next batter takes strike (or stays available)
    if (ball.isWicket) {
      if (nextBatterIdx < orderedBatters.length) {
        striker = orderedBatters[nextBatterIdx];
        nextBatterIdx += 1;
      }
    } else {
      // Odd runs swap strike (including bye/leg-bye odd runs or bat odd runs on no-ball)
      const swapRuns =
        ball.extraType === 'WIDE'
          ? ball.extras - 1
          : ball.extraType === 'NO_BALL'
            ? ball.runsOffBat
            : ball.totalRuns;
      if (swapRuns % 2 === 1) {
        const tmp = striker;
        striker = nonStriker;
        nonStriker = tmp;
      }
    }

    if (ball.isLegal) {
      legalBalls += 1;
      // End of over swaps strike & rotates bowler
      if (legalBalls % 6 === 0) {
        const tmp = striker;
        striker = nonStriker;
        nonStriker = tmp;
        lastBowlerId = activeBowler.id;
        const completedOvers = Math.floor(legalBalls / 6);
        activeBowler = bowlingPool[completedOvers % bowlingPool.length];
        if (activeBowler.id === lastBowlerId && bowlingPool.length > 1) {
          activeBowler = bowlingPool[(completedOvers + 1) % bowlingPool.length];
        }
      }
    }
  }

  const overNumber = Math.floor(legalBalls / 6) + 1;
  const ballNumber = (legalBalls % 6) + 1;

  return {
    striker,
    nonStriker,
    bowler: activeBowler,
    overNumber,
    ballNumber,
    legalBallsBefore: legalBalls,
    lastBowlerId,
  };
}
