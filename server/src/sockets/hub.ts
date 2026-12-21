import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import Redis from 'ioredis';
import { env } from '../config/env';
import { Ball } from '../models/Ball';

let io: SocketIOServer | null = null;
let redisPub: Redis | null = null;
let redisSub: Redis | null = null;

const REDIS_CHANNEL = 'krikbuzz:events';

export function initSocketHub(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    path: '/ws',
    cors: {
      origin: env.clientUrl === '*' ? '*' : [env.clientUrl, 'http://localhost:3000'],
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  if (env.redisUrl) {
    try {
      redisPub = new Redis(env.redisUrl);
      redisSub = new Redis(env.redisUrl);
      redisSub.subscribe(REDIS_CHANNEL, (err) => {
        if (err) console.error('[Redis] Subscribe error:', err);
        else console.log('[Redis] Subscribed to', REDIS_CHANNEL);
      });
      redisSub.on('message', (_channel, message) => {
        try {
          const parsed = JSON.parse(message) as { matchId: string; event: string; payload: unknown };
          io?.to(`match:${parsed.matchId}`).emit(parsed.event, parsed.payload);
        } catch (err) {
          console.error('[Redis] Message parse error:', err);
        }
      });
    } catch (err) {
      console.warn('[Redis] Failed to initialize Redis Pub/Sub, falling back to local broadcast:', err);
    }
  }

  io.on('connection', async (socket: Socket) => {
    const matchId = String(socket.handshake.query.matchId || 'demo');
    const sinceRaw = socket.handshake.query.since;
    const since = sinceRaw !== undefined && sinceRaw !== '' ? Number(sinceRaw) : null;

    socket.join(`match:${matchId}`);

    // Sequence-based missed-ball replay
    if (since !== null && !Number.isNaN(since) && since >= 0) {
      try {
        const missedBalls = await Ball.find({ matchId, seq: { $gt: since } })
          .sort({ seq: 1 })
          .lean();

        for (const b of missedBalls) {
          socket.emit('ball', {
            type: 'ball',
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
              scoreboard: b.scoreboardSnapshot,
              timestamp: b.timestamp,
            },
          });
        }
      } catch (err) {
        console.error('[WS] Replay error:', err);
      }
    }

    socket.on('join_match', (newMatchId: string) => {
      socket.join(`match:${newMatchId}`);
    });
  });

  return io;
}

export function broadcastMatchEvent(matchId: string, event: string, payload: unknown): void {
  if (redisPub) {
    redisPub.publish(REDIS_CHANNEL, JSON.stringify({ matchId, event, payload })).catch((err) => {
      console.error('[Redis] Publish error:', err);
      io?.to(`match:${matchId}`).emit(event, payload);
    });
  } else {
    io?.to(`match:${matchId}`).emit(event, payload);
  }
}

export function getIO(): SocketIOServer | null {
  return io;
}
