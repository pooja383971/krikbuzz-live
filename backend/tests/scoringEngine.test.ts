import { describe, expect, it } from 'vitest';
import {
  calculateRequiredRunRate,
  calculateRunRate,
  computeInningsScorecard,
  deriveNextCreaseState,
  formatBallSymbol,
  formatOvers,
  getRunsBucket,
  isLegalDelivery,
  resolveDeliveryOutcome,
  scorePrediction,
  type ScoringBallInput,
} from '../src/modules/scoring/scoringEngine';

function makeBall(overrides: Partial<ScoringBallInput> & Pick<ScoringBallInput, 'deliveryType'>): ScoringBallInput {
  const outcome = resolveDeliveryOutcome(overrides.deliveryType, {
    extraRuns: overrides.extras,
    batRunsOnNoBall: overrides.runsOffBat,
  });
  return {
    inningsNumber: 1,
    overNumber: 1,
    ballNumber: 1,
    isLegal: outcome.isLegal,
    deliveryType: outcome.deliveryType,
    extraType: outcome.extraType,
    runsOffBat: outcome.runsOffBat,
    extras: outcome.extras,
    totalRuns: outcome.totalRuns,
    isWicket: outcome.isWicket,
    wicketType: outcome.wicketType,
    strikerId: 'p1',
    strikerName: 'Rohit Sharma',
    nonStrikerId: 'p2',
    nonStrikerName: 'Shubman Gill',
    bowlerId: 'b1',
    bowlerName: 'Pat Cummins',
    ...overrides,
  };
}

describe('Cricket Scoring Engine (M2)', () => {
  it('formats legal overs accurately', () => {
    expect(formatOvers(0)).toBe('0.0');
    expect(formatOvers(1)).toBe('0.1');
    expect(formatOvers(5)).toBe('0.5');
    expect(formatOvers(6)).toBe('1.0');
    expect(formatOvers(13)).toBe('2.1');
    expect(formatOvers(120)).toBe('20.0');
  });

  it('distinguishes legal vs illegal deliveries correctly', () => {
    expect(isLegalDelivery('DOT')).toBe(true);
    expect(isLegalDelivery('SINGLE')).toBe(true);
    expect(isLegalDelivery('FOUR')).toBe(true);
    expect(isLegalDelivery('SIX')).toBe(true);
    expect(isLegalDelivery('WICKET')).toBe(true);
    expect(isLegalDelivery('BYE')).toBe(true);
    expect(isLegalDelivery('LEG_BYE')).toBe(true);
    expect(isLegalDelivery('WIDE')).toBe(false);
    expect(isLegalDelivery('NO_BALL')).toBe(false);
  });

  it('calculates run rate and required run rate using legal balls only', () => {
    expect(calculateRunRate(10, 0)).toBe(0);
    expect(calculateRunRate(12, 6)).toBe(12);
    expect(calculateRunRate(15, 10)).toBe(9);
    expect(calculateRequiredRunRate(null, 10, 6, 20)).toBeNull();
    expect(calculateRequiredRunRate(101, 50, 60, 20)).toBe(5.1);
    expect(calculateRequiredRunRate(100, 100, 60, 20)).toBe(0);
  });

  it('handles a mixed over with wides, no-balls, byes, boundaries, and wickets', () => {
    const balls: ScoringBallInput[] = [
      makeBall({ deliveryType: 'FOUR', ballNumber: 1 }), // 4 off bat, legal 1
      makeBall({ deliveryType: 'WIDE', ballNumber: 2, extras: 1 }), // 1 wide, NOT legal
      makeBall({ deliveryType: 'NO_BALL', ballNumber: 2, runsOffBat: 4 }), // 1 nb + 4 bat = 5, NOT legal
      makeBall({ deliveryType: 'SIX', ballNumber: 2 }), // 6 off bat, legal 2
      makeBall({ deliveryType: 'BYE', ballNumber: 3, extras: 2 }), // 2 byes, legal 3 (not charged to bowler!)
      makeBall({ deliveryType: 'LEG_BYE', ballNumber: 4, extras: 1 }), // 1 leg bye, legal 4 (not charged to bowler!)
      makeBall({ deliveryType: 'WICKET', ballNumber: 5, wicketType: 'bowled' }), // wicket, legal 5
      makeBall({ deliveryType: 'DOT', ballNumber: 6 }), // dot, legal 6 (completes over 1)
    ];

    const card = computeInningsScorecard({
      inningsNumber: 1,
      balls,
      oversPerInnings: 20,
      target: null,
    });

    // Total: 4 + 1 + 5 + 6 + 2 + 1 + 0 + 0 = 19 runs
    expect(card.runs).toBe(19);
    expect(card.wickets).toBe(1);
    expect(card.legalBalls).toBe(6);
    expect(card.overs).toBe('1.0');
    expect(card.runRate).toBe(19);
    expect(card.extras).toEqual({ total: 5, wides: 1, noBalls: 1, byes: 2, legByes: 1 });

    // Batter runs: 4 + 4 (no-ball off bat) + 6 = 14; balls faced excludes wide = 7
    const rohit = card.batting.find((b) => b.playerId === 'p1')!;
    expect(rohit.runs).toBe(14);
    expect(rohit.balls).toBe(7);
    expect(rohit.fours).toBe(2);
    expect(rohit.sixes).toBe(1);
    expect(rohit.isOut).toBe(true);

    // Bowler runs exclude byes (2) and leg-byes (1): 19 - 3 = 16
    const cummins = card.bowling.find((b) => b.playerId === 'b1')!;
    expect(cummins.legalBalls).toBe(6);
    expect(cummins.overs).toBe('1.0');
    expect(cummins.runs).toBe(16);
    expect(cummins.wickets).toBe(1);
    expect(cummins.wides).toBe(1);
    expect(cummins.noBalls).toBe(1);

    expect(card.recentOvers[0].isComplete).toBe(true);
    expect(card.recentOvers[0].runs).toBe(19);
    expect(card.recentOvers[0].symbols).toEqual(['4', 'Wd', '5Nb', '6', '2B', '1Lb', 'W', '0']);
    expect(formatBallSymbol(balls[2])).toBe('5Nb');
  });

  it('tracks strike rotation and bowler change after 6 legal balls', () => {
    const batters = [
      { id: 'p1', name: 'A', role: 'BATTER', battingOrder: 1 },
      { id: 'p2', name: 'B', role: 'BATTER', battingOrder: 2 },
      { id: 'p3', name: 'C', role: 'BATTER', battingOrder: 3 },
    ];
    const bowlers = [
      { id: 'b1', name: 'X', role: 'BOWLER', battingOrder: 10 },
      { id: 'b2', name: 'Y', role: 'BOWLER', battingOrder: 11 },
    ];

    const balls: ScoringBallInput[] = [
      makeBall({ deliveryType: 'SINGLE', strikerId: 'p1', strikerName: 'A', nonStrikerId: 'p2', nonStrikerName: 'B', bowlerId: 'b1', bowlerName: 'X' }),
      makeBall({ deliveryType: 'DOT', strikerId: 'p2', strikerName: 'B', nonStrikerId: 'p1', nonStrikerName: 'A', bowlerId: 'b1', bowlerName: 'X' }),
      makeBall({ deliveryType: 'DOT', strikerId: 'p2', strikerName: 'B', nonStrikerId: 'p1', nonStrikerName: 'A', bowlerId: 'b1', bowlerName: 'X' }),
      makeBall({ deliveryType: 'DOT', strikerId: 'p2', strikerName: 'B', nonStrikerId: 'p1', nonStrikerName: 'A', bowlerId: 'b1', bowlerName: 'X' }),
      makeBall({ deliveryType: 'DOT', strikerId: 'p2', strikerName: 'B', nonStrikerId: 'p1', nonStrikerName: 'A', bowlerId: 'b1', bowlerName: 'X' }),
      makeBall({ deliveryType: 'DOT', strikerId: 'p2', strikerName: 'B', nonStrikerId: 'p1', nonStrikerName: 'A', bowlerId: 'b1', bowlerName: 'X' }),
    ];

    const next = deriveNextCreaseState(balls, batters, bowlers);
    expect(next.overNumber).toBe(2);
    expect(next.ballNumber).toBe(1);
    expect(next.bowler.id).toBe('b2'); // Must switch bowler!
    expect(next.striker.id).toBe('p1'); // End-of-over swap puts p1 back on strike
  });
});

describe('Prediction Buckets & Points Rules (M4)', () => {
  it('maps runs into official buckets', () => {
    expect(getRunsBucket(0)).toBe('0-5');
    expect(getRunsBucket(5)).toBe('0-5');
    expect(getRunsBucket(6)).toBe('6-10');
    expect(getRunsBucket(10)).toBe('6-10');
    expect(getRunsBucket(11)).toBe('11+');
    expect(getRunsBucket(24)).toBe('11+');
  });

  it('awards 10 exact, 3 adjacent, 0 non-adjacent points', () => {
    expect(scorePrediction('0-5', 4)).toEqual({ actualBucket: '0-5', points: 10, isExact: true });
    expect(scorePrediction('0-5', 8)).toEqual({ actualBucket: '6-10', points: 3, isExact: false });
    expect(scorePrediction('0-5', 14)).toEqual({ actualBucket: '11+', points: 0, isExact: false });
    expect(scorePrediction('6-10', 2)).toEqual({ actualBucket: '0-5', points: 3, isExact: false });
    expect(scorePrediction('6-10', 7)).toEqual({ actualBucket: '6-10', points: 10, isExact: true });
    expect(scorePrediction('6-10', 12)).toEqual({ actualBucket: '11+', points: 3, isExact: false });
    expect(scorePrediction('11+', 3)).toEqual({ actualBucket: '0-5', points: 0, isExact: false });
    expect(scorePrediction('11+', 9)).toEqual({ actualBucket: '6-10', points: 3, isExact: false });
    expect(scorePrediction('11+', 15)).toEqual({ actualBucket: '11+', points: 10, isExact: true });
  });
});
