import http from 'http';
import { env } from './config/env';
import { connectDB } from './config/db';
import { createApp } from './app';
import { initSocketHub } from './sockets/hub';
import { matchSimulator } from './simulator/matchSimulator';

async function bootstrap() {
  await connectDB();

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocketHub(httpServer);

  await matchSimulator.ensureDemoMatch();
  matchSimulator.start('demo', 3000);

  httpServer.listen(env.port, () => {
    console.log(`[Server] Krikbuzz Live backend running on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('[Server] Fatal startup error:', err);
  process.exit(1);
});
