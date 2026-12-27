import Groq from 'groq-sdk';
import mongoose from 'mongoose';
import express from 'express';
import { isSmtpConfigured } from './services/emailService';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import authRoutes from './routes/auth';
import matchRoutes from './routes/matches';

export function createApp() {
  const app = express();

  app.use(helmet());

  const allowedOrigins = new Set(
    env.clientUrl
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (
          !origin ||
          env.clientUrl === '*' ||
          allowedOrigins.has(origin) ||
          /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) ||
          /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)
        ) {
          callback(null, true);
        } else {
          callback(new Error('Not allowed by CORS'));
        }
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  const authLimiter = rateLimit({
    windowMs: 60_000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts, please try again shortly.' },
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/api/health/apis', async (_req, res) => {
    const mongoStates: Record<number, string> = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting',
    };
    const mongodbStatus = {
      connected: mongoose.connection.readyState === 1,
      state: mongoStates[mongoose.connection.readyState] || 'unknown',
    };

    let groqStatus: { configured: boolean; working: boolean; model: string; error?: string } = {
      configured: Boolean(env.groqApiKey && env.groqApiKey !== 'your_groq_api_key_here'),
      working: false,
      model: env.aiModel,
    };

    if (groqStatus.configured) {
      try {
        const groq = new Groq({ apiKey: env.groqApiKey });
        await groq.models.list();
        groqStatus.working = true;
      } catch (err) {
        groqStatus.error = err instanceof Error ? err.message : 'Groq API check failed';
      }
    }

    let cricketApiStatus: {
      configured: boolean;
      working: boolean;
      matchesCount?: number;
      error?: string;
    } = {
      configured: Boolean(env.cricketApiKey && env.cricketApiKey.trim().length > 5),
      working: false,
    };

    if (cricketApiStatus.configured) {
      try {
        const baseUrl = env.cricketApiUrl.replace(/\/+$/, '');
        const key = encodeURIComponent(env.cricketApiKey.trim());
        const apiRes = await fetch(`${baseUrl}/matches?apikey=${key}&offset=0`, {
          signal: AbortSignal.timeout(8000),
        });
        const json = (await apiRes.json()) as { status?: string; reason?: string; data?: unknown[] };
        if (json.status === 'success') {
          cricketApiStatus.working = true;
          cricketApiStatus.matchesCount = Array.isArray(json.data) ? json.data.length : 0;
        } else {
          cricketApiStatus.error = json.reason || `API status: ${json.status || apiRes.status}`;
        }
      } catch (err) {
        cricketApiStatus.error = err instanceof Error ? err.message : 'Cricket API check failed';
      }
    }

    let sportmonksStatus: {
      configured: boolean;
      working: boolean;
      fixturesCount?: number;
      error?: string;
    } = {
      configured: Boolean(env.sportmonksApiToken && env.sportmonksApiToken.trim().length > 10),
      working: false,
    };

    if (sportmonksStatus.configured) {
      try {
        const smBase = env.sportmonksApiUrl.replace(/\/+$/, '');
        const smRes = await fetch(
          `${smBase}/livescores?api_token=${encodeURIComponent(env.sportmonksApiToken.trim())}`,
          { signal: AbortSignal.timeout(8000) }
        );
        const smJson = (await smRes.json()) as { data?: unknown[]; message?: string };
        if (smRes.ok && Array.isArray(smJson.data)) {
          sportmonksStatus.working = true;
          sportmonksStatus.fixturesCount = smJson.data.length;
        } else {
          sportmonksStatus.error = smJson.message || `HTTP ${smRes.status}`;
        }
      } catch (err) {
        sportmonksStatus.error = err instanceof Error ? err.message : 'Sportmonks API check failed';
      }
    }

    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      mongodb: mongodbStatus,
      groq: groqStatus,
      cricketApi: cricketApiStatus,
      sportmonks: sportmonksStatus,
      smtp: { configured: isSmtpConfigured() },
    });
  });

  app.use('/api/auth', authLimiter, authRoutes);
  app.use('/api/matches', matchRoutes);

  return app;
}
