import { describe, it, expect } from 'vitest';
import {
  applyDeliveryToState,
  calculateRunRate,
  formatOvers,
  ScoreboardState,
} from '../services/cricketScoring';
import { calculatePredictionPoints } from '../services/predictionService';

function baseState(): ScoreboardState {
  return {
    totalRuns: 0,
    wickets: 0,
    legalBalls: 0,
    currentOver: 0,
    currentBall: 0,
    striker: 'Virat Kohli',
    nonStriker: 'Rohit Sharma',
    currentBowler: 'Pat Cummins',
    recentBalls: [],
    batters: [
      { name: 'Virat Kohli', runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false },
      { name: 'Rohit Sharma', runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false },
    ],
    bowlers: [{ name: 'Pat Cummins', overs: 0, balls: 0, runsConceded: 0, wickets: 0 }],
  };
}

describe('Cricket Scoring Logic', () => {
  it('calculates overs and run rate correctly', () => {
    expect(formatOvers(0)).toBe('0.0');
    expect(formatOvers(111)).toBe('18.3');
    expect(calculateRunRate(186, 111)).toBe(10.05);
    expect(calculateRunRate(0, 0)).toBe(0);
  });

  it('handles normal delivery, boundary (4), and six (6)', () => {
    let state = baseState();
    let res = applyDeliveryToState(state, { batterRuns: 4, extraType: null, extraRuns: 0, isWicket: false });
    expect(res.nextState.totalRuns).toBe(4);
    expect(res.nextState.legalBalls).toBe(1);
    expect(res.nextState.batters[0].fours).toBe(1);

    res = applyDeliveryToState(res.nextState, { batterRuns: 6, extraType: null, extraRuns: 0, isWicket: false });
    expect(res.nextState.totalRuns).toBe(10);
    expect(res.nextState.legalBalls).toBe(2);
    expect(res.nextState.batters[0].sixes).toBe(1);
  });

  it('does not increment legal balls on wide or no-ball', () => {
    const state = baseState();
    const wideRes = applyDeliveryToState(state, { batterRuns: 0, extraType: 'wide', extraRuns: 1, isWicket: false });
    expect(wideRes.isLegal).toBe(false);
    expect(wideRes.nextState.legalBalls).toBe(0);
    expect(wideRes.nextState.totalRuns).toBe(1);

    const nbRes = applyDeliveryToState(wideRes.nextState, { batterRuns: 4, extraType: 'noball', extraRuns: 1, isWicket: false });
    expect(nbRes.isLegal).toBe(false);
    expect(nbRes.nextState.legalBalls).toBe(0);
    expect(nbRes.nextState.totalRuns).toBe(6);
  });

  it('handles byes and wickets', () => {
    const state = baseState();
    const byeRes = applyDeliveryToState(state, { batterRuns: 0, extraType: 'bye', extraRuns: 2, isWicket: false });
    expect(byeRes.isLegal).toBe(true);
    expect(byeRes.nextState.legalBalls).toBe(1);
    expect(byeRes.nextState.totalRuns).toBe(2);

    const wktRes = applyDeliveryToState(
      byeRes.nextState,
      { batterRuns: 0, extraType: null, extraRuns: 0, isWicket: true, wicketType: 'bowled' },
      'Suryakumar Yadav'
    );
    expect(wktRes.nextState.wickets).toBe(1);
    expect(wktRes.nextState.striker).toBe('Suryakumar Yadav');
  });
});

describe('Prediction Scoring', () => {
  it('awards 10 for exact, 3 for adjacent, 0 for non-adjacent', () => {
    expect(calculatePredictionPoints('6-10', 8)).toBe(10);
    expect(calculatePredictionPoints('0-5', 8)).toBe(3);
    expect(calculatePredictionPoints('11+', 8)).toBe(3);
    expect(calculatePredictionPoints('0-5', 14)).toBe(0);
    expect(calculatePredictionPoints('11+', 2)).toBe(0);
  });
});
