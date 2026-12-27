import mongoose, { Document, Schema } from 'mongoose';

export type UserRole = 'fan' | 'admin';
export type CricketFormat = 'T20' | 'ODI' | 'Test' | 'All Formats';

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  bio: string;
  favoriteTeam: string;
  favoritePlayer: string;
  favoriteFormat: CricketFormat;
  location: string;
  favoriteMoment: string;
  avatarColor: string;
  notificationsEnabled: boolean;
  createdAt: Date;
}

const AVATAR_COLORS = [
  '#10B981',
  '#3B82F6',
  '#F59E0B',
  '#EC4899',
  '#8B5CF6',
  '#06B6D4',
  '#EF4444',
];

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['fan', 'admin'], default: 'fan' },
    bio: { type: String, default: '', maxlength: 240, trim: true },
    favoriteTeam: { type: String, default: 'India', maxlength: 60, trim: true },
    favoritePlayer: { type: String, default: '', maxlength: 80, trim: true },
    favoriteFormat: {
      type: String,
      enum: ['T20', 'ODI', 'Test', 'All Formats'],
      default: 'T20',
    },
    location: { type: String, default: '', maxlength: 80, trim: true },
    favoriteMoment: { type: String, default: '', maxlength: 180, trim: true },
    avatarColor: {
      type: String,
      default: () => AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
    },
    notificationsEnabled: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

export const User = mongoose.model<IUser>('User', userSchema);
