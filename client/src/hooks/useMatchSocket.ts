'use client';

import { useEffect, useRef, useState } from 'react';
import { BatterStat, BowlerStat, ChatItem, LeaderboardEntry, MatchData } from '@/types/match';

const RAW_WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:5000';

function buildNativeWsUrl(matchId: string, since: number): string {
  const base = RAW_WS_URL.replace(/^http:\/\//i, 'ws://').replace(/^https:\/\//i, 'wss://').replace(/\/+$/, '');
  const params = new URLSearchParams({ matchId, since: String(since) });
  return `${base}/ws?${params.toString()}`;
}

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
    commentary?: string;
    commentaryStatus?: 'pending' | 'completed' | 'unavailable';
    scoreboard: {
      totalRuns: number;
      wickets: number;
      legalBalls: number;
      overs: string;
      runRate: number;
      requiredRunRate?: number | null;
      currentOver?: number;
      currentBall?: number;
      battingTeam?: string;
      bowlingTeam?: string;
      targetScore?: number | null;
      striker?: string;
      nonStriker?: string;
      currentBowler?: string;
      recentBalls?: string[];
      batters?: BatterStat[];
      bowlers?: BowlerStat[];
    };
    timestamp: string;
  };
}

interface UseMatchSocketOptions {
  matchId: string;
  ready: boolean;
  initialSeq: number;
  onBall: (payload: LiveBallPayload, isLive: boolean) => void;
  onCommentary: (seq: number, text: string, status: 'completed' | 'unavailable') => void;
  onChat: (msg: ChatItem) => void;
  onLeaderboard: (entries: LeaderboardEntry[]) => void;
  onInningsSummary: (summary: string, highlights: string[]) => void;
  onMatchUpdate: (match: MatchData) => void;
}

export function useMatchSocket({
  matchId,
  ready,
  initialSeq,
  onBall,
  onCommentary,
  onChat,
  onLeaderboard,
  onInningsSummary,
  onMatchUpdate,
}: UseMatchSocketOptions) {
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const lastSeqRef = useRef<number>(initialSeq);
  const seenSeqsRef = useRef<Set<number>>(new Set());

  // Keep latest callbacks in refs so socket doesn't reconnect on every render
  const callbacksRef = useRef({
    onBall,
    onCommentary,
    onChat,
    onLeaderboard,
    onInningsSummary,
    onMatchUpdate,
  });
  callbacksRef.current = {
    onBall,
    onCommentary,
    onChat,
    onLeaderboard,
    onInningsSummary,
    onMatchUpdate,
  };

  useEffect(() => {
    if (initialSeq > lastSeqRef.current) {
      lastSeqRef.current = initialSeq;
    }
  }, [initialSeq]);

  useEffect(() => {
    if (!ready) return;

    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      const since = lastSeqRef.current;
      const url = buildNativeWsUrl(matchId, since);

      try {
        ws = new WebSocket(url);
      } catch {
        scheduleReconnect();
        return;
      }

      const connectedAt = { ts: 0 };

      ws.onopen = () => {
        if (disposed) return;
        connectedAt.ts = Date.now();
        attempt = 0;
        setConnected(true);
        setReconnecting(false);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
          const type = msg.type;

          if (type === 'ball') {
            const payload = msg as unknown as LiveBallPayload;
            if (seenSeqsRef.current.has(payload.seq)) return;
            seenSeqsRef.current.add(payload.seq);
            if (payload.seq > lastSeqRef.current) {
              lastSeqRef.current = payload.seq;
            }
            const ballTime = payload.data?.timestamp ? new Date(payload.data.timestamp).getTime() : 0;
            // Treat ball as live only if received after connection settled or timestamp is fresh (< 15s)
            const isLive = Date.now() - ballTime < 15_000 || Date.now() - connectedAt.ts > 1500;
            callbacksRef.current.onBall(payload, isLive);
          } else if (type === 'commentary') {
            callbacksRef.current.onCommentary(
              Number(msg.seq),
              String(msg.text || ''),
              (msg.status as 'completed' | 'unavailable') || 'completed'
            );
          } else if (type === 'chat') {
            callbacksRef.current.onChat(msg as unknown as ChatItem);
          } else if (type === 'leaderboard') {
            callbacksRef.current.onLeaderboard((msg.leaderboard as LeaderboardEntry[]) || []);
          } else if (type === 'innings_summary') {
            callbacksRef.current.onInningsSummary(
              String(msg.summary || ''),
              Array.isArray(msg.highlights) ? msg.highlights.map(String) : []
            );
          } else if (type === 'match_update' && msg.match) {
            callbacksRef.current.onMatchUpdate(msg.match as MatchData);
          }
        } catch (err) {
          console.error('[WS] Message parse error:', err);
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        setConnected(false);
        setReconnecting(true);
        scheduleReconnect();
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    const scheduleReconnect = () => {
      if (disposed) return;
      const delay = Math.min(1000 * Math.pow(1.6, attempt), 15_000);
      attempt += 1;
      reconnectTimer = setTimeout(connect, delay);
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [matchId, ready]);

  return { connected, reconnecting };
}
