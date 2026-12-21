import mongoose, { Schema } from 'mongoose';

export interface IBatterStat {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  isOut: boolean;
}

export interface IBowlerStat {
  name: string;
  overs: number;
  balls: number;
  runsConceded: number;
  wickets: number;
}

export interface IMatch {
  _id: string;
  team1: string;
  team2: string;
  status: 'live' | 'paused' | 'completed';
  currentInnings: 1 | 2;
  battingTeam: string;
  bowlingTeam: string;
  totalRuns: number;
  wickets: number;
  legalBalls: number;
  currentOver: number;
  currentBall: number;
  targetScore: number | null;
  striker: string;
  nonStriker: string;
  currentBowler: string;
  lastSeq: number;
  recentBalls: string[];
  batters: IBatterStat[];
  bowlers: IBowlerStat[];
  inningsSummary?: string;
  createdAt: Date;
}

const batterStatSchema = new Schema<IBatterStat>(
  {
    name: { type: String, required: true },
    runs: { type: Number, default: 0 },
    balls: { type: Number, default: 0 },
    fours: { type: Number, default: 0 },
    sixes: { type: Number, default: 0 },
    isOut: { type: Boolean, default: false },
  },
  { _id: false }
);

const bowlerStatSchema = new Schema<IBowlerStat>(
  {
    name: { type: String, required: true },
    overs: { type: Number, default: 0 },
    balls: { type: Number, default: 0 },
    runsConceded: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
  },
  { _id: false }
);

const matchSchema = new Schema<IMatch>(
  {
    _id: { type: String, required: true },
    team1: { type: String, required: true },
    team2: { type: String, required: true },
    status: { type: String, enum: ['live', 'paused', 'completed'], default: 'live' },
    currentInnings: { type: Number, enum: [1, 2], default: 1 },
    battingTeam: { type: String, required: true },
    bowlingTeam: { type: String, required: true },
    totalRuns: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    currentOver: { type: Number, default: 0 },
    currentBall: { type: Number, default: 0 },
    targetScore: { type: Number, default: null },
    striker: { type: String, required: true },
    nonStriker: { type: String, required: true },
    currentBowler: { type: String, required: true },
    lastSeq: { type: Number, default: 0 },
    recentBalls: { type: [String], default: [] },
    batters: { type: [batterStatSchema], default: [] },
    bowlers: { type: [bowlerStatSchema], default: [] },
    inningsSummary: { type: String, default: undefined },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

export const Match = mongoose.model<IMatch>('Match', matchSchema);
