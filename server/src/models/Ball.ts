import mongoose, { Document, Schema } from 'mongoose';

export type ExtraType = 'wide' | 'noball' | 'bye' | 'legbye' | null;

export interface IBall extends Document {
  matchId: string;
  seq: number;
  innings: 1 | 2;
  over: number;
  ball: number;
  batter: string;
  bowler: string;
  batterRuns: number;
  totalRuns: number;
  extras: {
    type: ExtraType;
    runs: number;
  };
  isLegal: boolean;
  isWicket: boolean;
  wicketType?: string;
  scoreboardSnapshot: {
    totalRuns: number;
    wickets: number;
    legalBalls: number;
    overs: string;
    runRate: number;
  };
  timestamp: Date;
}

const ballSchema = new Schema<IBall>({
  matchId: { type: String, required: true, index: true },
  seq: { type: Number, required: true },
  innings: { type: Number, enum: [1, 2], required: true },
  over: { type: Number, required: true },
  ball: { type: Number, required: true },
  batter: { type: String, required: true },
  bowler: { type: String, required: true },
  batterRuns: { type: Number, required: true, default: 0 },
  totalRuns: { type: Number, required: true, default: 0 },
  extras: {
    type: { type: String, enum: ['wide', 'noball', 'bye', 'legbye', null], default: null },
    runs: { type: Number, default: 0 },
  },
  isLegal: { type: Boolean, required: true, default: true },
  isWicket: { type: Boolean, required: true, default: false },
  wicketType: { type: String, default: undefined },
  scoreboardSnapshot: {
    totalRuns: { type: Number, required: true },
    wickets: { type: Number, required: true },
    legalBalls: { type: Number, required: true },
    overs: { type: String, required: true },
    runRate: { type: Number, required: true },
  },
  timestamp: { type: Date, default: Date.now },
});

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });

export const Ball = mongoose.model<IBall>('Ball', ballSchema);
