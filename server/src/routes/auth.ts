import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { z } from 'zod';
import { IUser, User } from '../models/User';
import { EmailOtp } from '../models/EmailOtp';
import { Prediction } from '../models/Prediction';
import { ChatMessage } from '../models/ChatMessage';
import { getMatchLeaderboard } from '../services/predictionService';
import { sendLoginOtpEmail } from '../services/emailService';
import { env } from '../config/env';
import { validateBody } from '../middleware/validate';
import { authenticateJWT, AuthRequest } from '../middleware/auth';

const router = Router();

const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80).optional(),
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
    favoriteTeam: user.favoriteTeam || '',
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

    const derivedName =
      name && name.trim().length >= 2
        ? name.trim()
        : email
            .split('@')[0]
            .replace(/[._-]+/g, ' ')
            .replace(/\b\w/g, (c: string) => c.toUpperCase())
            .slice(0, 60);

    const passwordHash = await bcrypt.hash(password, 10);
    // Role is always forced to 'fan' on public signup
    const user = await User.create({
      name: derivedName.length >= 2 ? derivedName : 'Cricket Fan',
      email,
      passwordHash,
      role: 'fan',
      favoriteTeam: favoriteTeam || '',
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

// Email OTP Sign-In
const otpRequestSchema = z.object({
  email: z.string().trim().email('Invalid email address').toLowerCase(),
});

const otpVerifySchema = z.object({
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be a 6-digit number'),
  name: z.string().trim().min(2).max(80).optional(),
});

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 30 * 1000;
const OTP_MAX_ATTEMPTS = 5;

router.post('/otp/request', validateBody(otpRequestSchema), async (req: Request, res: Response): Promise<void> => {
  try {
    const { email } = req.body as { email: string };

    // Resend cooldown (30s per email)
    const recent = await EmailOtp.findOne({
      email,
      used: false,
      createdAt: { $gt: new Date(Date.now() - OTP_COOLDOWN_MS) },
    }).sort({ createdAt: -1 });

    if (recent) {
      const waitSec = Math.max(
        1,
        Math.ceil((OTP_COOLDOWN_MS - (Date.now() - recent.createdAt.getTime())) / 1000)
      );
      res.status(429).json({
        error: `Please wait ${waitSec}s before requesting another code.`,
      });
      return;
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const otpHash = await bcrypt.hash(code, 10);

    // Invalidate older unused codes for this email
    await EmailOtp.updateMany({ email, used: false }, { $set: { used: true } });

    await EmailOtp.create({
      email,
      otpHash,
      attempts: 0,
      used: false,
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    });

    const delivery = await sendLoginOtpEmail(email, code);
    const existingUser = await User.exists({ email });

    res.status(200).json({
      message: delivery.sentViaSmtp
        ? 'Verification code sent to your email.'
        : 'SMTP not configured — use the local dev code below to test.',
      expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
      cooldownSeconds: Math.floor(OTP_COOLDOWN_MS / 1000),
      sentViaSmtp: delivery.sentViaSmtp,
      isExistingUser: Boolean(existingUser),
      ...(delivery.devOtp ? { devOtp: delivery.devOtp } : {}),
    });
  } catch (err) {
    if (err instanceof Error && err.message === 'EMAIL_NOT_CONFIGURED') {
      res.status(503).json({
        error: 'Email delivery is not configured on the server yet. Please sign in with password or configure SMTP.',
      });
      return;
    }
    console.error('[Auth] OTP request error:', err);
    res.status(500).json({ error: 'Failed to send verification code' });
  }
});

router.post('/otp/verify', validateBody(otpVerifySchema), async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, otp, name } = req.body as { email: string; otp: string; name?: string };

    const record = await EmailOtp.findOne({ email, used: false }).sort({ createdAt: -1 });
    if (!record || record.expiresAt.getTime() < Date.now()) {
      res.status(401).json({ error: 'Code is invalid or expired. Please request a new one.' });
      return;
    }

    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      record.used = true;
      await record.save();
      res.status(429).json({ error: 'Too many failed attempts. Please request a new code.' });
      return;
    }

    const match = await bcrypt.compare(otp, record.otpHash);
    if (!match) {
      record.attempts += 1;
      if (record.attempts >= OTP_MAX_ATTEMPTS) record.used = true;
      await record.save();
      const remaining = Math.max(0, OTP_MAX_ATTEMPTS - record.attempts);
      res.status(401).json({
        error:
          remaining > 0
            ? `Incorrect verification code. ${remaining} attempt(s) left.`
            : 'Too many failed attempts. Please request a new code.',
      });
      return;
    }

    record.used = true;
    await record.save();

    let user = await User.findOne({ email });
    let isNewUser = false;

    if (!user) {
      isNewUser = true;
      const defaultName =
        name ||
        email
          .split('@')[0]
          .replace(/[._-]+/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase())
          .slice(0, 60) ||
        'Cricket Fan';
      // Random unguessable password hash since this account uses Email OTP
      const randomSecret = crypto.randomBytes(32).toString('hex');
      const passwordHash = await bcrypt.hash(randomSecret, 10);
      // Public OTP sign-in always creates role 'fan'
      user = await User.create({
        name: defaultName.length >= 2 ? defaultName : 'Cricket Fan',
        email,
        passwordHash,
        role: 'fan',
      });
    }

    const token = signToken(user);
    res.status(200).json({
      token,
      user: serializeUser(user),
      isNewUser,
    });
  } catch (err) {
    console.error('[Auth] OTP verify error:', err);
    res.status(500).json({ error: 'Failed to verify code' });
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
