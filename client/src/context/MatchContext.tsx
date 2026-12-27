'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { BallItem, ChatItem, LeaderboardEntry, MatchData, PredictionItem } from '@/types/match';
import { LiveBallPayload, useMatchSocket } from '@/hooks/useMatchSocket';

const OFFLINE_CACHE_KEY = 'krikbuzz_offline_match_demo';

interface MatchContextValue {
  match: MatchData | null;
  balls: BallItem[];
  leaderboard: LeaderboardEntry[];
  chatMessages: ChatItem[];
  myPredictions: PredictionItem[];
  loading: boolean;
  error: string;
  connected: boolean;
  reconnecting: boolean;
  offline: boolean;
  alertsEnabled: boolean;
  wicketToast: string | null;
  toggleWicketAlerts: () => Promise<void>;
  reload: () => Promise<void>;
  loadMyPredictions: () => Promise<void>;
  dismissWicketToast: () => void;
  runAdminAction: (action: 'start' | 'pause' | 'reset') => Promise<void>;
}

const MatchContext = createContext<MatchContextValue | undefined>(undefined);

export function MatchProvider({ children }: { children: React.ReactNode }) {
  const { user, refreshProfile } = useAuth();
  const [match, setMatch] = useState<MatchData | null>(null);
  const [balls, setBalls] = useState<BallItem[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatItem[]>([]);
  const [myPredictions, setMyPredictions] = useState<PredictionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [initialLoaded, setInitialLoaded] = useState(false);
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(false);
  const [alertsEnabled, setAlertsEnabled] = useState(false);
  const [wicketToast, setWicketToast] = useState<string | null>(null);

  useEffect(() => {
    setOffline(!navigator.onLine);
    const goOnline = () => setOffline(false);
    const goOffline = () => setOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    if ('Notification' in window && Notification.permission === 'granted') {
      const saved = localStorage.getItem('krikbuzz_wicket_alerts');
      setAlertsEnabled(saved !== 'off');
    }
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const toggleWicketAlerts = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      alert('Push notifications are not supported in this browser.');
      return;
    }
    if (alertsEnabled) {
      setAlertsEnabled(false);
      localStorage.setItem('krikbuzz_wicket_alerts', 'off');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      setAlertsEnabled(true);
      localStorage.setItem('krikbuzz_wicket_alerts', 'on');
    }
  }, [alertsEnabled]);

  const dismissWicketToast = useCallback(() => setWicketToast(null), []);

  const triggerWicketAlert = useCallback(
    (batter: string, bowler: string, wicketType?: string, scoreText?: string) => {
      const body = `${batter} is ${wicketType || 'out'} b ${bowler}${scoreText ? ` (${scoreText})` : ''}`;
      setWicketToast(`WICKET! ${body}`);
      setTimeout(() => setWicketToast(null), 6000);

      if (!alertsEnabled || typeof window === 'undefined' || !('Notification' in window)) return;
      if (Notification.permission !== 'granted') return;

      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.ready
          .then((reg) =>
            reg.showNotification('WICKET! Krikbuzz Live', {
              body,
              icon: '/icon.svg',
              badge: '/icon.svg',
              tag: 'krikbuzz-wicket',
            })
          )
          .catch(() => new Notification('WICKET! Krikbuzz Live', { body }));
      } else {
        new Notification('WICKET! Krikbuzz Live', { body });
      }
    },
    [alertsEnabled]
  );

  const reload = useCallback(async () => {
    try {
      setError('');
      setLoading(true);
      const [matchRes, ballsRes, lbRes, chatRes] = await Promise.all([
        apiFetch<{ match: MatchData }>('/api/matches/demo'),
        apiFetch<{ balls: BallItem[] }>('/api/matches/demo/balls?since=0'),
        apiFetch<{ leaderboard: LeaderboardEntry[] }>('/api/matches/demo/leaderboard'),
        apiFetch<{ messages: ChatItem[] }>('/api/matches/demo/chat'),
      ]);
      setMatch(matchRes.match);
      setBalls([...ballsRes.balls].reverse().slice(0, 100));
      setLeaderboard(lbRes.leaderboard);
      setChatMessages(chatRes.messages);
      setOffline(false);
      try {
        localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(matchRes.match));
      } catch {
        // ignore quota errors
      }
    } catch (err) {
      try {
        const cached = localStorage.getItem(OFFLINE_CACHE_KEY);
        if (cached) {
          setMatch(JSON.parse(cached) as MatchData);
          setOffline(true);
          setError('');
          return;
        }
      } catch {
        // ignore parse errors
      }
      setError(err instanceof Error ? err.message : 'Failed to load match data');
    } finally {
      setLoading(false);
      setInitialLoaded(true);
    }
  }, []);

  const loadMyPredictions = useCallback(async () => {
    if (!user) {
      setMyPredictions([]);
      return;
    }
    try {
      const res = await apiFetch<{ predictions: PredictionItem[] }>(
        '/api/matches/demo/predictions/me'
      );
      setMyPredictions(res.predictions);
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    loadMyPredictions();
  }, [loadMyPredictions]);

  const handleBall = useCallback(
    (payload: LiveBallPayload, isLive: boolean) => {
      const d = payload.data;
      const sb = d.scoreboard;

      setMatch((prev) => {
        if (!prev) return prev;
        const next: MatchData = {
          ...prev,
          currentInnings: d.innings,
          battingTeam: sb.battingTeam || prev.battingTeam,
          bowlingTeam: sb.bowlingTeam || prev.bowlingTeam,
          targetScore: sb.targetScore !== undefined ? sb.targetScore : prev.targetScore,
          totalRuns: sb.totalRuns,
          wickets: sb.wickets,
          legalBalls: sb.legalBalls,
          overs: sb.overs,
          runRate: sb.runRate,
          requiredRunRate:
            sb.requiredRunRate !== undefined ? sb.requiredRunRate : prev.requiredRunRate,
          currentOver: sb.currentOver !== undefined ? sb.currentOver : d.over,
          currentBall: sb.currentBall !== undefined ? sb.currentBall : d.ball,
          lastSeq: payload.seq,
          striker: sb.striker || prev.striker,
          nonStriker: sb.nonStriker || prev.nonStriker,
          currentBowler: sb.currentBowler || prev.currentBowler,
          recentBalls: sb.recentBalls || prev.recentBalls,
          batters: sb.batters || prev.batters,
          bowlers: sb.bowlers || prev.bowlers,
        };
        try {
          localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });

      const newBall: BallItem = {
        seq: payload.seq,
        innings: d.innings,
        over: d.over,
        ball: d.ball,
        batter: d.batter,
        bowler: d.bowler,
        batterRuns: d.batterRuns,
        totalRuns: d.runs,
        extras: d.extras,
        isLegal: d.isLegal,
        isWicket: d.wicket,
        wicketType: d.wicketType,
        commentary: d.commentary || '',
        commentaryStatus: d.commentaryStatus || 'pending',
        timestamp: d.timestamp,
      };

      setBalls((prev) => {
        if (prev.some((b) => b.seq === newBall.seq)) return prev;
        return [newBall, ...prev].slice(0, 100);
      });

      if (isLive && d.wicket) {
        triggerWicketAlert(
          d.batter,
          d.bowler,
          d.wicketType,
          `${sb.totalRuns}/${sb.wickets} in ${sb.overs}`
        );
      }
    },
    [triggerWicketAlert]
  );

  const handleCommentary = useCallback(
    (seq: number, text: string, status: 'completed' | 'unavailable') => {
      setBalls((prev) =>
        prev.map((b) => (b.seq === seq ? { ...b, commentary: text, commentaryStatus: status } : b))
      );
    },
    []
  );

  const handleChat = useCallback((msg: ChatItem) => {
    setChatMessages((prev) => {
      if (prev.some((m) => m._id === msg._id)) return prev;
      return [...prev, msg].slice(-80);
    });
  }, []);

  const handleLeaderboard = useCallback(
    (entries: LeaderboardEntry[]) => {
      setLeaderboard(entries);
      loadMyPredictions();
      if (user) refreshProfile();
    },
    [loadMyPredictions, refreshProfile, user]
  );

  const handleInningsSummary = useCallback((summary: string, highlights: string[]) => {
    setMatch((prev) =>
      prev
        ? {
            ...prev,
            inningsSummary: summary,
            inningsHighlights: highlights.length > 0 ? highlights : prev.inningsHighlights,
          }
        : prev
    );
  }, []);

  const handleMatchUpdate = useCallback(
    (updated: MatchData) => {
      setMatch((prev) => ({
        ...updated,
        inningsSummary: updated.inningsSummary || prev?.inningsSummary,
        inningsHighlights:
          updated.inningsHighlights && updated.inningsHighlights.length > 0
            ? updated.inningsHighlights
            : prev?.inningsHighlights,
      }));
      loadMyPredictions();
    },
    [loadMyPredictions]
  );

  const { connected, reconnecting } = useMatchSocket({
    matchId: 'demo',
    ready: initialLoaded,
    initialSeq: match?.lastSeq || 0,
    onBall: handleBall,
    onCommentary: handleCommentary,
    onChat: handleChat,
    onLeaderboard: handleLeaderboard,
    onInningsSummary: handleInningsSummary,
    onMatchUpdate: handleMatchUpdate,
  });

  const runAdminAction = useCallback(
    async (action: 'start' | 'pause' | 'reset') => {
      await apiFetch('/api/matches/demo/simulate', {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      if (action === 'reset') {
        await reload();
      }
    },
    [reload]
  );

  return (
    <MatchContext.Provider
      value={{
        match,
        balls,
        leaderboard,
        chatMessages,
        myPredictions,
        loading,
        error,
        connected,
        reconnecting,
        offline,
        alertsEnabled,
        wicketToast,
        toggleWicketAlerts,
        reload,
        loadMyPredictions,
        dismissWicketToast,
        runAdminAction,
      }}
    >
      {children}
      {wicketToast && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed bottom-20 right-4 z-50 flex max-w-sm items-center gap-3 rounded-xl border border-rose-500/50 bg-rose-950/95 px-4 py-3 text-sm font-semibold text-rose-100 shadow-2xl backdrop-blur md:bottom-5"
        >
          <span className="flex-1">{wicketToast}</span>
          <button
            type="button"
            onClick={dismissWicketToast}
            aria-label="Dismiss wicket alert"
            className="rounded px-1.5 py-0.5 text-xs text-rose-300 hover:bg-rose-900"
          >
            ✕
          </button>
        </div>
      )}
    </MatchContext.Provider>
  );
}

export function useMatch() {
  const ctx = useContext(MatchContext);
  if (!ctx) throw new Error('useMatch must be used inside MatchProvider');
  return ctx;
}
