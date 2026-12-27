import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'http';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { io as ioClient } from 'socket.io-client';
import WebSocket from 'ws';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db';
import { createApp } from '../app';
import { closeSocketHub, initSocketHub } from '../sockets/hub';
import { matchSimulator } from '../simulator/matchSimulator';
import { User } from '../models/User';
import { checkDeterministicModeration } from '../ai/aiService';

let mongoServer: MongoMemoryServer;
let httpServer: http.Server;
let baseUrl: string;
let wsBaseUrl: string;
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
      wsBaseUrl = `ws://localhost:${addr.port}`;
      resolve();
    });
  });
}, 30000);

afterAll(async () => {
  matchSimulator.pause('demo');
  await closeSocketHub();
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
      favoriteTeam: 'India',
      favoritePlayer: 'Virat Kohli',
      role: 'admin', // Attempt privilege escalation — must be ignored
    });
    expect(signup.status).toBe(201);
    expect(signup.body.user.role).toBe('fan');
    expect(signup.body.user.favoriteTeam).toBe('India');
    expect(signup.body.user.favoritePlayer).toBe('Virat Kohli');
    fanToken = signup.body.token;

    // Profile read & update (role escalation attempt ignored)
    const me = await request(baseUrl)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${fanToken}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('fan@test.com');
    expect(me.body.stats).toBeDefined();

    const updated = await request(baseUrl)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({
        favoriteTeam: 'Mumbai Indians',
        favoritePlayer: 'Jasprit Bumrah',
        favoriteFormat: 'T20',
        location: 'Mumbai',
        bio: 'Yorker fan!',
        role: 'admin',
      });
    expect(updated.status).toBe(200);
    expect(updated.body.user.role).toBe('fan');
    expect(updated.body.user.favoriteTeam).toBe('Mumbai Indians');
    expect(updated.body.user.favoritePlayer).toBe('Jasprit Bumrah');
    expect(updated.body.user.location).toBe('Mumbai');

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
    expect(adminLogin.body.user.role).toBe('admin');
    adminToken = adminLogin.body.token;

    // Admin can step simulator
    const stepOk = await request(baseUrl)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'step' });
    expect(stepOk.status).toBe(200);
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

  it('avoids false-positive moderation while blocking abuse (422) and rate limiting (429)', async () => {
    expect(checkDeterministicModeration('What an awesome audience today!').allowed).toBe(true);
    expect(checkDeterministicModeration('You are an idiot!').allowed).toBe(false);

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
        .send({ text: `Great audience shot ${i}` });
      expect(ok.status).toBe(201);
    }

    const rateLimited = await request(baseUrl)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: '6th message' });
    expect(rateLimited.status).toBe(429);
  });

  it('replays missed balls via Socket.IO AND native WebSocket (/ws)', async () => {
    await matchSimulator.step('demo');

    // Socket.IO replay
    const sioReplayed: number[] = [];
    await new Promise<void>((resolve, reject) => {
      const client = ioClient(baseUrl, {
        path: '/ws',
        query: { matchId: 'demo', since: '0' },
        transports: ['websocket'],
      });

      client.on('ball', (payload: { seq: number }) => {
        sioReplayed.push(payload.seq);
        if (sioReplayed.length >= 2) {
          client.disconnect();
          resolve();
        }
      });

      client.on('connect_error', reject);
      setTimeout(() => {
        client.disconnect();
        reject(new Error('Socket.IO replay timeout'));
      }, 5000);
    });
    expect(sioReplayed).toEqual([1, 2]);

    // Native WebSocket replay (/ws?matchId=demo&since=0)
    const nativeReplayed: Array<{ type: string; seq: number }> = [];
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(`${wsBaseUrl}/ws?matchId=demo&since=0`);

      ws.on('message', (data) => {
        const msg = JSON.parse(String(data)) as { type: string; seq: number };
        if (msg.type === 'ball') {
          nativeReplayed.push({ type: msg.type, seq: msg.seq });
          if (nativeReplayed.length >= 2) {
            ws.close();
            resolve();
          }
        }
      });

      ws.on('error', reject);
      setTimeout(() => {
        ws.close();
        reject(new Error('Native WebSocket replay timeout'));
      }, 5000);
    });
    expect(nativeReplayed).toEqual([
      { type: 'ball', seq: 1 },
      { type: 'ball', seq: 2 },
    ]);
  });

  it('fans out a live ball to 50 concurrent native WebSocket clients within 1 second', async () => {
    const clientCount = 50;
    const sockets: WebSocket[] = [];
    const receivedSeqs: number[] = [];

    const openPromises = Array.from({ length: clientCount }, () =>
      new Promise<WebSocket>((resolve, reject) => {
        const ws = new WebSocket(`${wsBaseUrl}/ws?matchId=demo`);
        ws.on('open', () => resolve(ws));
        ws.on('error', reject);
      })
    );

    const connected = await Promise.all(openPromises);
    sockets.push(...connected);

    const start = Date.now();
    const deliveryPromise = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Only ${receivedSeqs.length}/${clientCount} received`)), 1000);
      for (const ws of sockets) {
        ws.on('message', (data) => {
          const msg = JSON.parse(String(data)) as { type: string; seq: number };
          if (msg.type === 'ball') {
            receivedSeqs.push(msg.seq);
            if (receivedSeqs.length === clientCount) {
              clearTimeout(timer);
              resolve();
            }
          }
        });
      }
    });

    await matchSimulator.step('demo');
    await deliveryPromise;
    const elapsed = Date.now() - start;

    for (const ws of sockets) ws.close();

    expect(receivedSeqs).toHaveLength(clientCount);
    expect(new Set(receivedSeqs).size).toBe(1);
    expect(elapsed).toBeLessThan(1000);
  });

  it('answers grounded Ask the Match questions and refuses unanswerable ones', async () => {
    const grounded = await request(baseUrl)
      .post('/api/matches/demo/ask')
      .send({ question: 'What is the current run rate?' });
    expect(grounded.status).toBe(200);
    expect(typeof grounded.body.answer).toBe('string');
    expect(grounded.body.answer.toLowerCase()).toContain('run rate');

    const refused = await request(baseUrl)
      .post('/api/matches/demo/ask')
      .send({ question: 'What is the weather forecast at the stadium?' });
    expect(refused.status).toBe(200);
    expect(refused.body.answer.toLowerCase()).toContain("don't have enough match data");
  });

  it('returns balls after seq via REST endpoint', async () => {
    const res = await request(baseUrl).get('/api/matches/demo/balls?since=1');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.balls)).toBe(true);
    expect(res.body.balls.every((b: { seq: number }) => b.seq > 1)).toBe(true);
  });

  it('supports Email OTP request, wrong-code rejection, and verification sign-in', async () => {
    const reqRes = await request(baseUrl)
      .post('/api/auth/otp/request')
      .send({ email: 'otpfan@test.com' });
    expect(reqRes.status).toBe(200);
    expect(reqRes.body.devOtp).toMatch(/^\d{6}$/);

    // Wrong OTP rejected
    const bad = await request(baseUrl)
      .post('/api/auth/otp/verify')
      .send({ email: 'otpfan@test.com', otp: '000000' });
    expect(bad.status).toBe(401);

    // Valid OTP signs in and creates fan account
    const ok = await request(baseUrl)
      .post('/api/auth/otp/verify')
      .send({ email: 'otpfan@test.com', otp: reqRes.body.devOtp, name: 'OTP Fan' });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeTruthy();
    expect(ok.body.user.role).toBe('fan');
    expect(ok.body.isNewUser).toBe(true);
  });

  it('separates demoMatch from real live matches in /api/matches/schedule', async () => {
    const res = await request(baseUrl).get('/api/matches/schedule');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.live)).toBe(true);
    expect(Array.isArray(res.body.today)).toBe(true);
    expect(Array.isArray(res.body.tomorrow)).toBe(true);
    expect(res.body.live.some((m: { id: string }) => m.id === 'demo')).toBe(false);
    expect(res.body.demoMatch?.id).toBe('demo');
  });
});
