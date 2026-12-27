import http from 'http';
import bcrypt from 'bcryptjs';
import { env } from './config/env';
import { connectDB, disconnectDB } from './config/db';
import { createApp } from './app';
import { closeSocketHub, initSocketHub } from './sockets/hub';
import { matchSimulator } from './simulator/matchSimulator';
import { ensureScheduledMatches } from './services/cricketApiService';
import { User } from './models/User';

async function bootstrapAdminIfConfigured(): Promise<void> {
  if (!env.adminEmail || !env.adminPassword) return;
  const existing = await User.findOne({ email: env.adminEmail.toLowerCase() });
  if (!existing) {
    const passwordHash = await bcrypt.hash(env.adminPassword, 10);
    await User.create({
      name: env.adminName,
      email: env.adminEmail.toLowerCase(),
      passwordHash,
      role: 'admin',
    });
    console.log(`[Auth] Bootstrapped admin user: ${env.adminEmail}`);
  }
}

async function bootstrap() {
  await connectDB();
  await bootstrapAdminIfConfigured();

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocketHub(httpServer);

  await matchSimulator.ensureDemoMatch();
  await ensureScheduledMatches();
  if (!env.disableSimulator) {
    matchSimulator.start('demo', 3000);
  } else {
    console.log('[Simulator] Disabled on this instance (DISABLE_SIMULATOR=true)');
  }

  httpServer.listen(env.port, () => {
    console.log(`[Server] Krikbuzz Live backend running on http://localhost:${env.port}`);
  });

  const shutdown = async () => {
    console.log('[Server] Shutting down gracefully...');
    matchSimulator.pause('demo');
    await closeSocketHub();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    await disconnectDB();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[Server] Fatal startup error:', err);
  process.exit(1);
});
