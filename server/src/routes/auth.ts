import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { z } from 'zod';
import { IUser, User } from '../models/User';
import { Prediction } from '../models/Prediction';
import { ChatMessage } from '../models/ChatMessage';
import { getMatchLeaderboard } from '../services/predictionService';
import { env } from '../config/env';
import { validateBody } from '../middleware/validate';
import { authenticateJWT, AuthRequest } from '../middleware/auth';

const router = Router();

const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  favoriteTeam: z.string().trim().max(60).optional(),
  favoritePlayer: z.string().trim().max(80).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const profileUpdateSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80).optional(),
  bio: z.string().trim().max(240, 'Bio must be 240 characters or fewer').optional(),
  favoriteTeam: z.string().trim().max(60).optional(),
  favoritePlayer: z.string().trim().max(80).optional(),
  favoriteFormat: z.enum(['T20', 'ODI', 'Test', 'All Formats']).optional(),
  location: z.string().trim().max(80).optional(),
  favoriteMoment: z.string().trim().max(180).optional(),
  avatarColor: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color')
    .optional(),
  notificationsEnabled: z.boolean().optional(),
});

function serializeUser(user: IUser) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    bio: user.bio || '',
    favoriteTeam: user.favoriteTeam || 'India',
    favoritePlayer: user.favoritePlayer || '',
    favoriteFormat: user.favoriteFormat || 'T20',
    location: user.location || '',
    favoriteMoment: user.favoriteMoment || '',
    avatarColor: user.avatarColor || '#10B981',
    notificationsEnabled: Boolean(user.notificationsEnabled),
    createdAt: user.createdAt,
  };
}

function signToken(user: { _id: unknown; name: string; email: string; role: 'fan' | 'admin' }): string {
  return jwt.sign(
    {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: '7d' }
  );
}

async function computeUserStats(userId: string) {
  const objectId = new mongoose.Types.ObjectId(userId);
  const [predAgg, chatCount, leaderboard] = await Promise.all([
    Prediction.aggregate([
      { $match: { userId: objectId } },
      {
        $group: {
          _id: null,
          totalPoints: { $sum: '$points' },
          totalPredictions: { $sum: 1 },
          correctPredictions: {
            $sum: { $cond: [{ $eq: ['$points', 10] }, 1, 0] },
          },
          scoredPredictions: {
            $sum: { $cond: [{ $eq: ['$status', 'scored'] }, 1, 0] },
          },
        },
      },
    ]),
    ChatMessage.countDocuments({ userId: objectId, moderationStatus: 'approved' }),
    getMatchLeaderboard('demo'),
  ]);

  const row = predAgg[0];
  const entry = leaderboard.find((e) => e.userId === userId);
  return {
    totalPoints: row?.totalPoints || 0,
    totalPredictions: row?.totalPredictions || 0,
    correctPredictions: row?.correctPredictions || 0,
    scoredPredictions: row?.scoredPredictions || 0,
    chatMessagesCount: chatCount,
    rank: entry?.rank ?? null,
  };
}

router.post('/signup', validateBody(signupSchema), async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password, favoriteTeam, favoritePlayer } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      res.status(409).json({ error: 'Email already registered' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    // Role is always forced to 'fan' on public signup
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: 'fan',
      favoriteTeam: favoriteTeam || 'India',
      favoritePlayer: favoritePlayer || '',
    });

    const token = signToken(user);
    res.status(201).json({
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    console.error('[Auth] Signup error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/login', validateBody(loginSchema), async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const token = signToken(user);
    res.status(200).json({
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    console.error('[Auth] Login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/me', authenticateJWT, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.user!.id);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const stats = await computeUserStats(String(user._id));
    res.json({ user: serializeUser(user), stats });
  } catch (err) {
    console.error('[Auth] Me error:', err);
    res.status(500).json({ error: 'Failed to load profile' });
  }
});

const handleProfileUpdate = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const updates = req.body as z.infer<typeof profileUpdateSchema>;
    // Explicitly pick safe fields — never allow role, email, or passwordHash changes here
    const allowed: Partial<IUser> = {};
    if (updates.name !== undefined) allowed.name = updates.name;
    if (updates.bio !== undefined) allowed.bio = updates.bio;
    if (updates.favoriteTeam !== undefined) allowed.favoriteTeam = updates.favoriteTeam;
    if (updates.favoritePlayer !== undefined) allowed.favoritePlayer = updates.favoritePlayer;
    if (updates.favoriteFormat !== undefined) allowed.favoriteFormat = updates.favoriteFormat;
    if (updates.location !== undefined) allowed.location = updates.location;
    if (updates.favoriteMoment !== undefined) allowed.favoriteMoment = updates.favoriteMoment;
    if (updates.avatarColor !== undefined) allowed.avatarColor = updates.avatarColor;
    if (updates.notificationsEnabled !== undefined) {
      allowed.notificationsEnabled = updates.notificationsEnabled;
    }

    const user = await User.findByIdAndUpdate(
      req.user!.id,
      { $set: allowed },
      { new: true, runValidators: true }
    );

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    // Keep cached username aligned on future chat/prediction docs via refreshed token
    const token = signToken(user);
    const stats = await computeUserStats(String(user._id));

    res.json({
      token,
      user: serializeUser(user),
      stats,
    });
  } catch (err) {
    console.error('[Auth] Profile update error:', err);
    res.status(500).json({ error: 'Failed to update profile' });
  }
};

router.put('/profile', authenticateJWT, validateBody(profileUpdateSchema), handleProfileUpdate);
router.patch('/profile', authenticateJWT, validateBody(profileUpdateSchema), handleProfileUpdate);

export default router;
