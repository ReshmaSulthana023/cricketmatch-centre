import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'http';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { io as ioClient } from 'socket.io-client';
import { connectDB, disconnectDB } from '../config/db';
import { createApp } from '../app';
import { initSocketHub } from '../sockets/hub';
import { matchSimulator } from '../simulator/matchSimulator';
import { User } from '../models/User';
import bcrypt from 'bcryptjs';

let mongoServer: MongoMemoryServer;
let httpServer: http.Server;
let baseUrl: string;
let fanToken: string;
let adminToken: string;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  const app = createApp();
  httpServer = http.createServer(app);
  initSocketHub(httpServer);

  await matchSimulator.ensureDemoMatch();

  // Create an admin user directly in DB
  const passwordHash = await bcrypt.hash('admin123', 10);
  await User.create({
    name: 'Admin User',
    email: 'admin@krikbuzz.live',
    passwordHash,
    role: 'admin',
  });

  await new Promise<void>((resolve) => {
    httpServer.listen(0, () => {
      const addr = httpServer.address() as { port: number };
      baseUrl = `http://localhost:${addr.port}`;
      resolve();
    });
  });
}, 30000);

afterAll(async () => {
  matchSimulator.pause('demo');
  await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  await disconnectDB();
  await mongoServer.stop();
});

describe('API & WebSocket Integration', () => {
  it('GET /api/health returns ok', async () => {
    const res = await request(baseUrl).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('handles signup, duplicate email, login, and role protection', async () => {
    const signup = await request(baseUrl).post('/api/auth/signup').send({
      name: 'Test Fan',
      email: 'fan@test.com',
      password: 'password123',
    });
    expect(signup.status).toBe(201);
    expect(signup.body.user.role).toBe('fan');
    fanToken = signup.body.token;

    const dup = await request(baseUrl).post('/api/auth/signup').send({
      name: 'Test Fan 2',
      email: 'fan@test.com',
      password: 'password123',
    });
    expect(dup.status).toBe(409);

    const badLogin = await request(baseUrl).post('/api/auth/login').send({
      email: 'fan@test.com',
      password: 'wrongpassword',
    });
    expect(badLogin.status).toBe(401);

    // Fan cannot access admin simulate endpoint
    const forbidden = await request(baseUrl)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ action: 'step' });
    expect(forbidden.status).toBe(403);

    // Admin login
    const adminLogin = await request(baseUrl).post('/api/auth/login').send({
      email: 'admin@krikbuzz.live',
      password: 'admin123',
    });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.token;
  });

  it('validates predictions, rejects duplicates & locked overs', async () => {
    const valid = await request(baseUrl)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: 1, over: 5, bucket: '6-10' });
    expect(valid.status).toBe(201);

    const dup = await request(baseUrl)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: 1, over: 5, bucket: '0-5' });
    expect(dup.status).toBe(409);

    const locked = await request(baseUrl)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: 1, over: 0, bucket: '0-5' });
    expect(locked.status).toBe(400);
  });

  it('enforces chat moderation (422) and rate limiting (429)', async () => {
    const abusive = await request(baseUrl)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'You are an idiot!' });
    expect(abusive.status).toBe(422);
    expect(abusive.body.code).toBe('CONTENT_MODERATION_FAILED');

    for (let i = 0; i < 5; i++) {
      const ok = await request(baseUrl)
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ text: `Great shot ${i}` });
      expect(ok.status).toBe(201);
    }

    const rateLimited = await request(baseUrl)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: '6th message' });
    expect(rateLimited.status).toBe(429);
  });

  it('delivers live balls and replays missed balls via WebSocket', async () => {
    // Step 2 balls
    await matchSimulator.step('demo');
    await matchSimulator.step('demo');

    const replayed: number[] = [];
    await new Promise<void>((resolve, reject) => {
      const client = ioClient(baseUrl, {
        path: '/ws',
        query: { matchId: 'demo', since: '0' },
        transports: ['websocket'],
      });

      client.on('ball', (payload: { seq: number }) => {
        replayed.push(payload.seq);
        if (replayed.length >= 2) {
          client.disconnect();
          resolve();
        }
      });

      client.on('connect_error', reject);
      setTimeout(() => {
        client.disconnect();
        reject(new Error('WebSocket replay timeout'));
      }, 5000);
    });

    expect(replayed).toEqual([1, 2]);
  });

  it('answers grounded Ask the Match questions', async () => {
    const res = await request(baseUrl)
      .post('/api/matches/demo/ask')
      .send({ question: 'What is the current run rate?' });
    expect(res.status).toBe(200);
    expect(typeof res.body.answer).toBe('string');
    expect(res.body.answer.length).toBeGreaterThan(5);
  });
});
