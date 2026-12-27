import { Server as HttpServer, IncomingMessage } from 'http';
import { Duplex } from 'stream';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { WebSocketServer, WebSocket } from 'ws';
import Redis from 'ioredis';
import { env } from '../config/env';
import { Ball } from '../models/Ball';
import { Commentary } from '../models/Commentary';

let io: SocketIOServer | null = null;
let wss: WebSocketServer | null = null;
let redisPub: Redis | null = null;
let redisSub: Redis | null = null;

const REDIS_CHANNEL = 'krikbuzz:events';

interface NativeClientState {
  ws: WebSocket;
  matchId: string;
  replaying: boolean;
  buffer: Array<{ event: string; payload: unknown }>;
  lastReplayedSeq: number;
}

const nativeRooms = new Map<string, Set<NativeClientState>>();

function formatBallMessage(b: {
  seq: number;
  matchId: string;
  innings: 1 | 2;
  over: number;
  ball: number;
  batter: string;
  bowler: string;
  batterRuns: number;
  totalRuns: number;
  extras: { type: string | null; runs: number };
  isLegal: boolean;
  isWicket: boolean;
  wicketType?: string;
  scoreboardSnapshot: {
    totalRuns: number;
    wickets: number;
    legalBalls: number;
    overs: string;
    runRate: number;
  };
  timestamp: Date;
}, commentary?: { text: string; status: 'pending' | 'completed' | 'unavailable' }) {
  return {
    type: 'ball' as const,
    seq: b.seq,
    matchId: b.matchId,
    data: {
      innings: b.innings,
      over: b.over,
      ball: b.ball,
      batter: b.batter,
      bowler: b.bowler,
      batterRuns: b.batterRuns,
      runs: b.totalRuns,
      extras: b.extras,
      isLegal: b.isLegal,
      wicket: b.isWicket,
      wicketType: b.wicketType,
      commentary: commentary?.text || '',
      commentaryStatus: commentary?.status || 'pending',
      scoreboard: b.scoreboardSnapshot,
      timestamp: b.timestamp,
    },
  };
}

function sendNativeJson(ws: WebSocket, event: string, payload: unknown): void {
  if (ws.readyState !== WebSocket.OPEN) return;
  try {
    const obj =
      payload && typeof payload === 'object' && !Array.isArray(payload)
        ? { type: event, ...(payload as Record<string, unknown>) }
        : { type: event, data: payload };
    ws.send(JSON.stringify(obj));
  } catch (err) {
    console.error('[WS:native] Send error:', err);
  }
}

function deliverToLocalClients(matchId: string, event: string, payload: unknown): void {
  // 1. Socket.IO clients
  io?.to(`match:${matchId}`).emit(event, payload);

  // 2. Native WebSocket clients (with ordered buffer during replay)
  const room = nativeRooms.get(matchId);
  if (!room) return;
  for (const client of room) {
    if (client.replaying) {
      client.buffer.push({ event, payload });
    } else {
      sendNativeJson(client.ws, event, payload);
    }
  }
}

function parseOriginOption(): boolean | string[] {
  if (env.clientUrl === '*') return true;
  const list = env.clientUrl
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (!list.includes('http://localhost:3000')) list.push('http://localhost:3000');
  return list;
}

async function replayMissedBalls(
  matchId: string,
  since: number,
  emitBall: (msg: ReturnType<typeof formatBallMessage>) => void
): Promise<number> {
  const missedBalls = await Ball.find({ matchId, seq: { $gt: since } })
    .sort({ seq: 1 })
    .limit(500)
    .lean();

  if (missedBalls.length === 0) return since;

  const seqs = missedBalls.map((b) => b.seq);
  const commentaries = await Commentary.find({ matchId, seq: { $in: seqs } }).lean();
  const commMap = new Map(commentaries.map((c) => [c.seq, { text: c.text, status: c.status }]));

  let lastSeq = since;
  for (const b of missedBalls) {
    emitBall(formatBallMessage(b, commMap.get(b.seq)));
    if (b.seq > lastSeq) lastSeq = b.seq;
  }
  return lastSeq;
}

export function initSocketHub(httpServer: HttpServer): SocketIOServer {
  // Socket.IO handles Engine.IO upgrades (URLs containing EIO=);
  // native WebSocketServer handles raw ws://.../ws?matchId=...&since=... upgrades.
  io = new SocketIOServer(httpServer, {
    path: '/ws',
    cors: {
      origin: parseOriginOption(),
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    allowRequest: (req, callback) => {
      // Let Socket.IO accept Engine.IO requests (polling or WS upgrade)
      callback(null, true);
    },
  });

  wss = new WebSocketServer({ noServer: true });

  // Intercept HTTP upgrade requests BEFORE Socket.IO grabs non-EIO /ws upgrades
  const existingUpgradeListeners = httpServer.listeners('upgrade').slice();
  httpServer.removeAllListeners('upgrade');

  httpServer.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const rawUrl = req.url || '/';
    let parsed: URL;
    try {
      parsed = new URL(rawUrl, 'http://localhost');
    } catch {
      socket.destroy();
      return;
    }

    const isWsPath = parsed.pathname === '/ws' || parsed.pathname === '/ws/';
    const isSocketIO = parsed.searchParams.has('EIO') || parsed.searchParams.has('transport');

    if (isWsPath && !isSocketIO) {
      wss!.handleUpgrade(req, socket, head, (ws) => {
        wss!.emit('connection', ws, req);
      });
      return;
    }

    // Forward Engine.IO / Socket.IO upgrades to Socket.IO's registered listeners
    for (const listener of existingUpgradeListeners) {
      (listener as (req: IncomingMessage, socket: Duplex, head: Buffer) => void).call(
        httpServer,
        req,
        socket,
        head
      );
    }
  });

  // Redis Pub/Sub for horizontal scaling across multiple instances
  if (env.redisUrl) {
    try {
      redisPub = new Redis(env.redisUrl, { maxRetriesPerRequest: 3 });
      redisSub = new Redis(env.redisUrl, { maxRetriesPerRequest: 3 });

      redisPub.on('error', (err) => console.error('[Redis:pub] Error:', err.message));
      redisSub.on('error', (err) => console.error('[Redis:sub] Error:', err.message));

      redisSub.subscribe(REDIS_CHANNEL, (err) => {
        if (err) console.error('[Redis] Subscribe error:', err);
        else console.log('[Redis] Subscribed to', REDIS_CHANNEL);
      });

      redisSub.on('message', (_channel, message) => {
        try {
          const parsed = JSON.parse(message) as { matchId: string; event: string; payload: unknown };
          deliverToLocalClients(parsed.matchId, parsed.event, parsed.payload);
        } catch (err) {
          console.error('[Redis] Message parse error:', err);
        }
      });
    } catch (err) {
      console.warn('[Redis] Failed to initialize Redis Pub/Sub, falling back to local broadcast:', err);
    }
  }

  // Native WebSocket connection handler (/ws?matchId=demo&since=5)
  wss.on('connection', async (ws: WebSocket, req: IncomingMessage) => {
    const parsed = new URL(req.url || '/ws', 'http://localhost');
    const matchId = parsed.searchParams.get('matchId') || 'demo';
    const sinceRaw = parsed.searchParams.get('since');
    const since = sinceRaw !== null && sinceRaw !== '' ? Number(sinceRaw) : null;
    const shouldReplay = since !== null && !Number.isNaN(since) && since >= 0;

    const clientState: NativeClientState = {
      ws,
      matchId,
      replaying: shouldReplay,
      buffer: [],
      lastReplayedSeq: shouldReplay ? since! : -1,
    };

    if (!nativeRooms.has(matchId)) {
      nativeRooms.set(matchId, new Set());
    }
    nativeRooms.get(matchId)!.add(clientState);

    ws.on('close', () => {
      const room = nativeRooms.get(matchId);
      if (room) {
        room.delete(clientState);
        if (room.size === 0) nativeRooms.delete(matchId);
      }
    });

    ws.on('error', (err) => {
      console.error('[WS:native] Socket error:', err.message);
    });

    // Heartbeat / client ping support
    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(String(data)) as { type?: string };
        if (msg.type === 'ping') {
          sendNativeJson(ws, 'pong', { ts: Date.now() });
        }
      } catch {
        // Ignore non-JSON client messages
      }
    });

    if (shouldReplay) {
      try {
        const lastSeq = await replayMissedBalls(matchId, since!, (ballMsg) => {
          sendNativeJson(ws, 'ball', ballMsg);
        });
        clientState.lastReplayedSeq = lastSeq;
      } catch (err) {
        console.error('[WS:native] Replay error:', err);
      } finally {
        // Flush buffered live messages in order, skipping any ball already replayed
        const buffered = clientState.buffer;
        clientState.buffer = [];
        clientState.replaying = false;
        for (const item of buffered) {
          if (item.event === 'ball' && item.payload && typeof item.payload === 'object') {
            const seq = (item.payload as { seq?: number }).seq;
            if (typeof seq === 'number' && seq <= clientState.lastReplayedSeq) continue;
            if (typeof seq === 'number') clientState.lastReplayedSeq = seq;
          }
          sendNativeJson(ws, item.event, item.payload);
        }
      }
    }
  });

  // Socket.IO connection handler (backward compatibility for socket.io-client)
  io.on('connection', async (socket: Socket) => {
    const matchId = String(socket.handshake.query.matchId || 'demo');
    const sinceRaw = socket.handshake.query.since;
    const since = sinceRaw !== undefined && sinceRaw !== '' ? Number(sinceRaw) : null;
    const shouldReplay = since !== null && !Number.isNaN(since) && since >= 0;

    let currentMatchId = matchId;

    if (shouldReplay) {
      let lastReplayedSeq = since!;
      try {
        lastReplayedSeq = await replayMissedBalls(matchId, since!, (ballMsg) => {
          socket.emit('ball', ballMsg);
        });
      } catch (err) {
        console.error('[WS:socketio] Replay error:', err);
      }

      socket.join(`match:${matchId}`);

      // Catch up any ball emitted in the tiny window between replay query and room join
      try {
        await replayMissedBalls(matchId, lastReplayedSeq, (ballMsg) => {
          socket.emit('ball', ballMsg);
        });
      } catch (err) {
        console.error('[WS:socketio] Post-join catch-up error:', err);
      }
    } else {
      socket.join(`match:${matchId}`);
    }

    socket.on('join_match', (newMatchId: string) => {
      socket.leave(`match:${currentMatchId}`);
      currentMatchId = String(newMatchId || 'demo');
      socket.join(`match:${currentMatchId}`);
    });
  });

  return io;
}

export function broadcastMatchEvent(matchId: string, event: string, payload: unknown): void {
  if (redisPub) {
    redisPub.publish(REDIS_CHANNEL, JSON.stringify({ matchId, event, payload })).catch((err) => {
      console.error('[Redis] Publish error:', err);
      deliverToLocalClients(matchId, event, payload);
    });
  } else {
    deliverToLocalClients(matchId, event, payload);
  }
}

export function getIO(): SocketIOServer | null {
  return io;
}

export async function closeSocketHub(): Promise<void> {
  if (wss) {
    for (const client of wss.clients) {
      client.close();
    }
    await new Promise<void>((resolve) => wss?.close(() => resolve()));
    wss = null;
  }
  nativeRooms.clear();
  if (io) {
    await new Promise<void>((resolve) => io?.close(() => resolve()));
    io = null;
  }
  if (redisSub) {
    redisSub.disconnect();
    redisSub = null;
  }
  if (redisPub) {
    redisPub.disconnect();
    redisPub = null;
  }
}
