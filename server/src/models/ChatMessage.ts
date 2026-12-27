import mongoose, { Document, Schema } from 'mongoose';

export interface IChatMessage extends Document {
  matchId: string;
  userId: mongoose.Types.ObjectId;
  username: string;
  text: string;
  moderationStatus: 'approved' | 'rejected';
  createdAt: Date;
}

const chatMessageSchema = new Schema<IChatMessage>(
  {
    matchId: { type: String, required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    username: { type: String, required: true },
    text: { type: String, required: true, maxlength: 500 },
    moderationStatus: { type: String, enum: ['approved', 'rejected'], default: 'approved' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

chatMessageSchema.index({ matchId: 1, createdAt: -1 });

export const ChatMessage = mongoose.model<IChatMessage>('ChatMessage', chatMessageSchema);
