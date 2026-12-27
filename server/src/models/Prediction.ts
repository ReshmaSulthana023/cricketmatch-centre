import mongoose, { Document, Schema } from 'mongoose';

export type PredictionBucket = '0-5' | '6-10' | '11+';

export interface IPrediction extends Document {
  userId: mongoose.Types.ObjectId;
  username: string;
  matchId: string;
  cycle: number;
  innings: 1 | 2;
  over: number;
  bucket: PredictionBucket;
  points: number;
  status: 'pending' | 'scored';
  createdAt: Date;
}

const predictionSchema = new Schema<IPrediction>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    username: { type: String, required: true },
    matchId: { type: String, required: true, index: true },
    cycle: { type: Number, required: true, default: 1 },
    innings: { type: Number, enum: [1, 2], required: true },
    over: { type: Number, required: true },
    bucket: { type: String, enum: ['0-5', '6-10', '11+'], required: true },
    points: { type: Number, default: 0 },
    status: { type: String, enum: ['pending', 'scored'], default: 'pending' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

predictionSchema.index({ userId: 1, matchId: 1, cycle: 1, innings: 1, over: 1 }, { unique: true });

export const Prediction = mongoose.model<IPrediction>('Prediction', predictionSchema);
