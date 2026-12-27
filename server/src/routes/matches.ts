import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { Match } from '../models/Match';
import { Ball } from '../models/Ball';
import { Commentary } from '../models/Commentary';
import { Prediction } from '../models/Prediction';
import { ChatMessage } from '../models/ChatMessage';
import { authenticateJWT, requireAdmin, AuthRequest } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { matchSimulator } from '../simulator/matchSimulator';
import { getMatchLeaderboard } from '../services/predictionService';
import { answerMatchQuestion, moderateChatMessage } from '../ai/aiService';
import { broadcastMatchEvent } from '../sockets/hub';
import { calculateRequiredRunRate, calculateRunRate, formatOvers } from '../services/cricketScoring';
import {
  findApiMatchByTeams,
  getApiMatchDetails,
  getMatchSchedule,
  getSportmonksMatchDetails,
} from '../services/cricketApiService';

const router = Router();

// In-memory sliding-window rate limiter for chat: max 5 messages per 10 seconds per user
const chatRateMap = new Map<string, number[]>();

function isChatRateLimited(userId: string): boolean {
  const now = Date.now();
  const windowMs = 10_000;
  const maxMsgs = 5;
  const timestamps = (chatRateMap.get(userId) || []).filter((t) => now - t < windowMs);
  chatRateMap.set(userId, timestamps);
  return timestamps.length >= maxMsgs;
}

function recordChatMessageTimestamp(userId: string): void {
  const now = Date.now();
  const windowMs = 10_000;
  const timestamps = (chatRateMap.get(userId) || []).filter((t) => now - t < windowMs);
  timestamps.push(now);
  chatRateMap.set(userId, timestamps);

  // Opportunistic cleanup to keep map bounded
  if (chatRateMap.size > 1000) {
    for (const [key, ts] of chatRateMap.entries()) {
      const fresh = ts.filter((t) => now - t < windowMs);
      if (fresh.length === 0) chatRateMap.delete(key);
      else chatRateMap.set(key, fresh);
    }
  }
}

// GET /api/matches (optional ?status=live|upcoming|completed)
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const statusFilter = req.query.status ? String(req.query.status) : undefined;
    const query =
      statusFilter && ['live', 'upcoming', 'paused', 'completed'].includes(statusFilter)
        ? { status: statusFilter }
        : {};
    const matches = await Match.find(query).lean();
    const enriched = matches.map((m) => ({
      ...m,
      overs: formatOvers(m.legalBalls),
      runRate: calculateRunRate(m.totalRuns, m.legalBalls),
      requiredRunRate: calculateRequiredRunRate(m.targetScore, m.totalRuns, m.legalBalls),
    }));
    res.json({ matches: enriched });
  } catch (err) {
    console.error('[Matches] List error:', err);
    res.status(500).json({ error: 'Failed to fetch matches' });
  }
});

// GET /api/matches/schedule (must be defined BEFORE /:id)
router.get('/schedule', async (req: Request, res: Response): Promise<void> => {
  try {
    const refresh = req.query.refresh === 'true';
    const schedule = await getMatchSchedule(refresh);
    res.json(schedule);
  } catch (err) {
    console.error('[Matches] Schedule error:', err);
    res.status(500).json({ error: 'Failed to fetch match schedule' });
  }
});

// POST /api/matches (Admin-only: schedule a real match manually)
const createMatchSchema = z.object({
  team1: z.string().trim().min(2).max(60),
  team2: z.string().trim().min(2).max(60),
  seriesName: z.string().trim().min(2).max(120).optional(),
  matchFormat: z.enum(['T20', 'ODI', 'Test']).default('T20'),
  venue: z.string().trim().max(120).optional(),
  scheduledStart: z.string().datetime().optional(),
  status: z.enum(['upcoming', 'live', 'completed']).default('upcoming'),
  statusText: z.string().trim().max(160).optional(),
});

router.post(
  '/',
  authenticateJWT,
  requireAdmin,
  validateBody(createMatchSchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const body = req.body as z.infer<typeof createMatchSchema>;
      const slug = `${body.team1}-${body.team2}-${Date.now()}`
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-');

      const match = await Match.create({
        _id: slug,
        team1: body.team1,
        team2: body.team2,
        status: body.status,
        source: 'manual',
        seriesName: body.seriesName || 'Scheduled Cricket Match',
        matchFormat: body.matchFormat,
        venue: body.venue || 'Venue TBC',
        scheduledStart: body.scheduledStart ? new Date(body.scheduledStart) : undefined,
        statusText: body.statusText || 'Scheduled fixture',
        battingTeam: body.team1,
        bowlingTeam: body.team2,
        striker: 'TBC',
        nonStriker: 'TBC',
        currentBowler: 'TBC',
      });

      res.status(201).json({ match });
    } catch (err) {
      console.error('[Matches] Create error:', err);
      res.status(500).json({ error: 'Failed to create match' });
    }
  }
);

// GET /api/matches/:id
router.get('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    if (id.startsWith('sm_')) {
      const smMatch = await getSportmonksMatchDetails(id);
      if (!smMatch) {
        res.status(404).json({ error: 'Match not found' });
        return;
      }
      res.json({ match: smMatch });
      return;
    }
    if (id.startsWith('api_')) {
      const apiMatch = await getApiMatchDetails(id);
      if (!apiMatch) {
        res.status(404).json({ error: 'Match not found' });
        return;
      }
      res.json({ match: apiMatch });
      return;
    }

    const match = await Match.findById(id).lean();
    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }

    // If this is a seeded schedule fixture, try enriching with live CricketData.org details
    if (id !== 'demo' && match.source === 'manual') {
      const apiMatch = await findApiMatchByTeams(match.team1, match.team2);
      if (apiMatch) {
        res.json({ match: apiMatch });
        return;
      }
    }

    res.json({
      match: {
        ...match,
        overs: formatOvers(match.legalBalls),
        runRate: calculateRunRate(match.totalRuns, match.legalBalls),
        requiredRunRate: calculateRequiredRunRate(match.targetScore, match.totalRuns, match.legalBalls),
      },
    });
  } catch (err) {
    console.error('[Matches] Get error:', err);
    res.status(500).json({ error: 'Failed to fetch match' });
  }
});

// GET /api/matches/:id/balls?since=<seq>
router.get('/:id/balls', async (req: Request, res: Response): Promise<void> => {
  try {
    const matchId = String(req.params.id);
    const sinceParam = req.query.since;
    const since = sinceParam !== undefined ? Number(sinceParam) : 0;
    const limitParam = req.query.limit;
    const parsedLimit = limitParam !== undefined ? Number(limitParam) : 500;
    const limit = Number.isNaN(parsedLimit) ? 500 : Math.min(Math.max(1, parsedLimit), 1000);

    if (Number.isNaN(since) || since < 0) {
      res.status(400).json({ error: 'Invalid since sequence number' });
      return;
    }

    const balls = await Ball.find({ matchId, seq: { $gt: since } })
      .sort({ seq: 1 })
      .limit(limit)
      .lean();

    const seqs = balls.map((b) => b.seq);
    const commentaries = await Commentary.find({ matchId, seq: { $in: seqs } }).lean();
    const commMap = new Map(commentaries.map((c) => [c.seq, c]));

    const enriched = balls.map((b) => ({
      ...b,
      commentary: commMap.get(b.seq)?.text || '',
      commentaryStatus: commMap.get(b.seq)?.status || 'pending',
    }));

    res.json({ balls: enriched });
  } catch (err) {
    console.error('[Matches] Balls error:', err);
    res.status(500).json({ error: 'Failed to fetch balls' });
  }
});

// POST /api/matches/:id/simulate (Admin-only)
const simulateSchema = z.object({
  action: z.enum(['start', 'pause', 'resume', 'reset', 'step']),
});

router.post(
  '/:id/simulate',
  authenticateJWT,
  requireAdmin,
  validateBody(simulateSchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const matchId = String(req.params.id);
      const { action } = req.body as { action: 'start' | 'pause' | 'resume' | 'reset' | 'step' };

      if (action === 'reset') {
        const match = await matchSimulator.reset(matchId);
        res.json({ status: 'reset', match });
        return;
      }

      const exists = await Match.exists({ _id: matchId });
      if (!exists) {
        res.status(404).json({ error: 'Match not found' });
        return;
      }

      if (action === 'start' || action === 'resume') {
        await Match.findByIdAndUpdate(matchId, { status: 'live' });
        matchSimulator.start(matchId);
        res.json({ status: 'live', running: true });
        return;
      }
      if (action === 'pause') {
        matchSimulator.pause(matchId);
        res.json({ status: 'paused', running: false });
        return;
      }
      if (action === 'step') {
        await matchSimulator.step(matchId);
        res.json({ status: 'stepped' });
        return;
      }
    } catch (err) {
      console.error('[Simulate] Error:', err);
      res.status(500).json({ error: 'Simulation action failed' });
    }
  }
);

// POST /api/matches/:id/predictions
const predictionSchema = z.object({
  innings: z.union([z.literal(1), z.literal(2)]),
  over: z.number().int().min(0).max(19),
  bucket: z.enum(['0-5', '6-10', '11+']),
});

router.post(
  '/:id/predictions',
  authenticateJWT,
  validateBody(predictionSchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const matchId = String(req.params.id);
      const { innings, over, bucket } = req.body as {
        innings: 1 | 2;
        over: number;
        bucket: '0-5' | '6-10' | '11+';
      };

      const match = await Match.findById(matchId).lean();
      if (!match) {
        res.status(404).json({ error: 'Match not found' });
        return;
      }

      const cycle = match.cycle || 1;

      // Lock check: prediction must be submitted BEFORE the over begins
      if (
        innings < match.currentInnings ||
        (innings === match.currentInnings && over <= match.currentOver)
      ) {
        res.status(400).json({ error: 'Predictions for this over are locked' });
        return;
      }

      const existing = await Prediction.findOne({
        userId: req.user!.id,
        matchId,
        cycle,
        innings,
        over,
      });
      if (existing) {
        res.status(409).json({ error: 'Prediction already submitted for this over' });
        return;
      }

      const prediction = await Prediction.create({
        userId: req.user!.id,
        username: req.user!.name,
        matchId,
        cycle,
        innings,
        over,
        bucket,
        points: 0,
        status: 'pending',
      });

      res.status(201).json({ prediction });
    } catch (err: unknown) {
      if (err && typeof err === 'object' && (err as { code?: number }).code === 11000) {
        res.status(409).json({ error: 'Prediction already submitted for this over' });
        return;
      }
      console.error('[Predictions] Error:', err);
      res.status(500).json({ error: 'Failed to submit prediction' });
    }
  }
);

// GET /api/matches/:id/predictions/me
router.get('/:id/predictions/me', authenticateJWT, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const matchId = String(req.params.id);
    const predictions = await Prediction.find({ matchId, userId: req.user!.id })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();
    res.json({ predictions });
  } catch (err) {
    console.error('[Predictions] My predictions error:', err);
    res.status(500).json({ error: 'Failed to fetch predictions' });
  }
});

// GET /api/matches/:id/leaderboard
router.get('/:id/leaderboard', async (req: Request, res: Response): Promise<void> => {
  try {
    const leaderboard = await getMatchLeaderboard(String(req.params.id));
    res.json({ leaderboard });
  } catch (err) {
    console.error('[Leaderboard] Error:', err);
    res.status(500).json({ error: 'Failed to fetch leaderboard' });
  }
});

// GET /api/matches/:id/chat
router.get('/:id/chat', async (req: Request, res: Response): Promise<void> => {
  try {
    const messages = await ChatMessage.find({
      matchId: String(req.params.id),
      moderationStatus: 'approved',
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json({ messages: messages.reverse() });
  } catch (err) {
    console.error('[Chat] History error:', err);
    res.status(500).json({ error: 'Failed to fetch chat history' });
  }
});

// POST /api/matches/:id/chat
const chatSchema = z.object({
  text: z.string().trim().min(1, 'Message cannot be empty').max(500, 'Message too long'),
});

router.post(
  '/:id/chat',
  authenticateJWT,
  validateBody(chatSchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const matchId = String(req.params.id);
      const userId = req.user!.id;

      const matchExists = await Match.exists({ _id: matchId });
      if (!matchExists) {
        res.status(404).json({ error: 'Match not found' });
        return;
      }

      if (isChatRateLimited(userId)) {
        res.status(429).json({
          error: 'Rate limit exceeded. Maximum 5 messages per 10 seconds.',
        });
        return;
      }

      const { text } = req.body as { text: string };
      const moderation = await moderateChatMessage(text);

      if (!moderation.allowed) {
        res.status(422).json({
          error: 'Message rejected by moderation',
          code: 'CONTENT_MODERATION_FAILED',
        });
        return;
      }

      recordChatMessageTimestamp(userId);

      const msg = await ChatMessage.create({
        matchId,
        userId,
        username: req.user!.name,
        text,
        moderationStatus: 'approved',
      });

      const payload = {
        _id: String(msg._id),
        matchId: msg.matchId,
        userId: String(msg.userId),
        username: msg.username,
        text: msg.text,
        createdAt: msg.createdAt,
      };

      broadcastMatchEvent(matchId, 'chat', payload);
      res.status(201).json({ message: payload });
    } catch (err) {
      console.error('[Chat] Post error:', err);
      res.status(500).json({ error: 'Failed to send message' });
    }
  }
);

// POST /api/matches/:id/ask
const askSchema = z.object({
  question: z.string().trim().min(2, 'Question is too short').max(300),
});

router.post(
  '/:id/ask',
  validateBody(askSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const matchId = String(req.params.id);
      const { question } = req.body as { question: string };
      const answer = await answerMatchQuestion(matchId, question);
      res.json({ answer });
    } catch (err) {
      console.error('[Ask] Error:', err);
      res.status(500).json({ error: 'Failed to process question' });
    }
  }
);

export default router;
