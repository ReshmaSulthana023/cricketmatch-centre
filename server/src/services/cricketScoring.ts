import { ExtraType } from '../models/Ball';
import { IBatterStat, IBowlerStat } from '../models/Match';

export interface DeliveryInput {
  batterRuns: number;
  extraType: ExtraType;
  extraRuns: number;
  isWicket: boolean;
  wicketType?: string;
}

export interface ScoreboardState {
  totalRuns: number;
  wickets: number;
  legalBalls: number;
  currentOver: number;
  currentBall: number;
  striker: string;
  nonStriker: string;
  currentBowler: string;
  recentBalls: string[];
  batters: IBatterStat[];
  bowlers: IBowlerStat[];
}

export function formatOvers(legalBalls: number): string {
  const overs = Math.floor(legalBalls / 6);
  const balls = legalBalls % 6;
  return `${overs}.${balls}`;
}

export function calculateRunRate(totalRuns: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  return Number(((totalRuns * 6) / legalBalls).toFixed(2));
}

export function calculateRequiredRunRate(
  targetScore: number | null,
  totalRuns: number,
  legalBalls: number,
  maxOvers = 20
): number | null {
  if (targetScore === null) return null;
  const runsNeeded = Math.max(0, targetScore - totalRuns);
  const ballsRemaining = Math.max(0, maxOvers * 6 - legalBalls);
  if (ballsRemaining === 0) return runsNeeded > 0 ? 99.99 : 0;
  return Number(((runsNeeded * 6) / ballsRemaining).toFixed(2));
}

export function formatBallBadge(delivery: DeliveryInput): string {
  if (delivery.isWicket) return 'W';
  if (delivery.extraType === 'wide') return delivery.extraRuns > 1 ? `${delivery.extraRuns}Wd` : 'Wd';
  if (delivery.extraType === 'noball') return delivery.batterRuns > 0 ? `${delivery.batterRuns + 1}Nb` : 'Nb';
  if (delivery.extraType === 'bye') return `${delivery.extraRuns}B`;
  if (delivery.extraType === 'legbye') return `${delivery.extraRuns}Lb`;
  return String(delivery.batterRuns);
}

export function applyDeliveryToState(
  state: ScoreboardState,
  delivery: DeliveryInput,
  nextBatterName?: string,
  nextBowlerName?: string
): {
  isLegal: boolean;
  totalDeliveryRuns: number;
  overCompleted: boolean;
  completedOverNumber: number;
  deliveryOver: number;
  deliveryBall: number;
  nextState: ScoreboardState;
} {
  const isLegal = delivery.extraType !== 'wide' && delivery.extraType !== 'noball';
  const totalDeliveryRuns = delivery.batterRuns + delivery.extraRuns;

  const deliveryOver = state.currentOver;
  const deliveryBall = isLegal ? state.currentBall + 1 : state.currentBall;

  const totalRuns = state.totalRuns + totalDeliveryRuns;
  const wickets = state.wickets + (delivery.isWicket ? 1 : 0);
  const legalBalls = state.legalBalls + (isLegal ? 1 : 0);

  // Update batter stats
  const batters = state.batters.map((b) => ({ ...b }));
  let strikerStat = batters.find((b) => b.name === state.striker);
  if (!strikerStat) {
    strikerStat = { name: state.striker, runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false };
    batters.push(strikerStat);
  }
  if (delivery.extraType !== 'wide') {
    strikerStat.balls += 1;
  }
  strikerStat.runs += delivery.batterRuns;
  if (delivery.batterRuns === 4) strikerStat.fours += 1;
  if (delivery.batterRuns === 6) strikerStat.sixes += 1;
  if (delivery.isWicket) {
    strikerStat.isOut = true;
  }

  // Update bowler stats
  const bowlers = state.bowlers.map((b) => ({ ...b }));
  let bowlerStat = bowlers.find((b) => b.name === state.currentBowler);
  if (!bowlerStat) {
    bowlerStat = { name: state.currentBowler, overs: 0, balls: 0, runsConceded: 0, wickets: 0 };
    bowlers.push(bowlerStat);
  }
  if (isLegal) {
    bowlerStat.balls += 1;
    bowlerStat.overs = Math.floor(bowlerStat.balls / 6);
  }
  if (delivery.extraType !== 'bye' && delivery.extraType !== 'legbye') {
    bowlerStat.runsConceded += totalDeliveryRuns;
  }
  if (delivery.isWicket) {
    bowlerStat.wickets += 1;
  }

  // Strike rotation & wicket replacement
  let striker = state.striker;
  let nonStriker = state.nonStriker;

  if (delivery.isWicket && nextBatterName) {
    striker = nextBatterName;
    if (!batters.find((b) => b.name === nextBatterName)) {
      batters.push({ name: nextBatterName, runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false });
    }
  } else {
    const runsForStrikeRotation =
      delivery.extraType === 'bye' || delivery.extraType === 'legbye'
        ? delivery.extraRuns
        : delivery.batterRuns;
    if (runsForStrikeRotation % 2 === 1) {
      [striker, nonStriker] = [nonStriker, striker];
    }
  }

  // Over completion
  let currentOver = state.currentOver;
  let currentBall = deliveryBall;
  let currentBowler = state.currentBowler;
  let overCompleted = false;
  const completedOverNumber = state.currentOver;

  if (isLegal && deliveryBall >= 6) {
    overCompleted = true;
    currentOver += 1;
    currentBall = 0;
    [striker, nonStriker] = [nonStriker, striker];
    if (nextBowlerName) {
      currentBowler = nextBowlerName;
      if (!bowlers.find((b) => b.name === nextBowlerName)) {
        bowlers.push({ name: nextBowlerName, overs: 0, balls: 0, runsConceded: 0, wickets: 0 });
      }
    }
  }

  const badge = formatBallBadge(delivery);
  const recentBalls = [...state.recentBalls, badge].slice(-12);

  return {
    isLegal,
    totalDeliveryRuns,
    overCompleted,
    completedOverNumber,
    deliveryOver,
    deliveryBall,
    nextState: {
      totalRuns,
      wickets,
      legalBalls,
      currentOver,
      currentBall,
      striker,
      nonStriker,
      currentBowler,
      recentBalls,
      batters,
      bowlers,
    },
  };
}
