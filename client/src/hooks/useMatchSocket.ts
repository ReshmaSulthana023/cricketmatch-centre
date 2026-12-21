'use client';

import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { BallItem, ChatItem, LeaderboardEntry } from '@/types/match';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:5000';

export interface LiveBallPayload {
  type: 'ball';
  seq: number;
  matchId: string;
  data: {
    innings: 1 | 2;
    over: number;
    ball: number;
    batter: string;
    bowler: string;
    batterRuns: number;
    runs: number;
    extras: { type: string | null; runs: number };
    isLegal: boolean;
    wicket: boolean;
    wicketType?: string;
    scoreboard: {
      totalRuns: number;
      wickets: number;
      legalBalls: number;
      overs: string;
      runRate: number;
      striker?: string;
      nonStriker?: string;
      currentBowler?: string;
      recentBalls?: string[];
    };
    timestamp: string;
  };
}

interface UseMatchSocketOptions {
  matchId: string;
  initialSeq: number;
  onBall: (payload: LiveBallPayload) => void;
  onCommentary: (seq: number, text: string, status: 'completed' | 'unavailable') => void;
  onChat: (msg: ChatItem) => void;
  onLeaderboard: (entries: LeaderboardEntry[]) => void;
  onInningsSummary: (summary: string) => void;
}

export function useMatchSocket({
  matchId,
  initialSeq,
  onBall,
  onCommentary,
  onChat,
  onLeaderboard,
  onInningsSummary,
}: UseMatchSocketOptions) {
  const [connected, setConnected] = useState(false);
  const lastSeqRef = useRef<number>(initialSeq);
  const seenSeqsRef = useRef<Set<number>>(new Set());
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (initialSeq > lastSeqRef.current) {
      lastSeqRef.current = initialSeq;
    }
  }, [initialSeq]);

  useEffect(() => {
    const socket = io(WS_URL, {
      path: '/ws',
      query: {
        matchId,
        since: String(lastSeqRef.current),
      },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 15000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.io.on('reconnect_attempt', () => {
      // Update since query param before reconnecting so missed balls are replayed
      socket.io.opts.query = {
        matchId,
        since: String(lastSeqRef.current),
      };
    });

    socket.on('ball', (payload: LiveBallPayload) => {
      if (seenSeqsRef.current.has(payload.seq)) return;
      seenSeqsRef.current.add(payload.seq);
      if (payload.seq > lastSeqRef.current) {
        lastSeqRef.current = payload.seq;
      }
      onBall(payload);
    });

    socket.on(
      'commentary',
      (payload: { seq: number; text: string; status: 'completed' | 'unavailable' }) => {
        onCommentary(payload.seq, payload.text, payload.status);
      }
    );

    socket.on('chat', (msg: ChatItem) => {
      onChat(msg);
    });

    socket.on('leaderboard', (payload: { leaderboard: LeaderboardEntry[] }) => {
      onLeaderboard(payload.leaderboard);
    });

    socket.on('innings_summary', (payload: { summary: string }) => {
      onInningsSummary(payload.summary);
    });

    return () => {
      socket.disconnect();
    };
  }, [matchId]);

  return { connected };
}
