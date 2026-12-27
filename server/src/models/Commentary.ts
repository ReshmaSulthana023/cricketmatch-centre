import mongoose, { Document, Schema } from 'mongoose';

export interface ICommentary extends Document {
  matchId: string;
  seq: number;
  text: string;
  status: 'pending' | 'completed' | 'unavailable';
  createdAt: Date;
}

const commentarySchema = new Schema<ICommentary>(
  {
    matchId: { type: String, required: true },
    seq: { type: Number, required: true },
    text: { type: String, default: '' },
    status: { type: String, enum: ['pending', 'completed', 'unavailable'], default: 'pending' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

commentarySchema.index({ matchId: 1, seq: 1 }, { unique: true });

export const Commentary = mongoose.model<ICommentary>('Commentary', commentarySchema);
