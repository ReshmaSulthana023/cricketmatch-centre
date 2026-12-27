import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import authRoutes from './routes/auth';
import matchRoutes from './routes/matches';

export function createApp() {
  const app = express();

  app.use(helmet());

  const corsOrigin =
    env.clientUrl === '*'
      ? true
      : Array.from(
          new Set([
            ...env.clientUrl.split(',').map((s) => s.trim()).filter(Boolean),
            'http://localhost:3000',
          ])
        );

  app.use(
    cors({
      origin: corsOrigin,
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

  app.use('/api/auth', authLimiter, authRoutes);
  app.use('/api/matches', matchRoutes);

  return app;
}
