'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { BallItem, ChatItem, LeaderboardEntry, MatchData, PredictionItem } from '@/types/match';
import { LiveBallPayload, useMatchSocket } from '@/hooks/useMatchSocket';
import { Scoreboard } from '@/components/scoreboard/Scoreboard';
import { BallFeed } from '@/components/live-feed/BallFeed';
import { PredictionPanel } from '@/components/predictions/PredictionPanel';
import { LeaderboardPanel } from '@/components/leaderboard/LeaderboardPanel';
import { FanChat } from '@/components/chat/FanChat';
import { AskMatch } from '@/components/ask-match/AskMatch';
import { Activity, LogOut, Play, Pause, RotateCcw, Shield } from 'lucide-react';

export default function HomePage() {
  const { user, logout } = useAuth();
  const [match, setMatch] = useState<MatchData | null>(null);
  const [balls, setBalls] = useState<BallItem[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatItem[]>([]);
  const [myPredictions, setMyPredictions] = useState<PredictionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadInitialData = useCallback(async () => {
    try {
      setError('');
      const [matchRes, ballsRes, lbRes, chatRes] = await Promise.all([
        apiFetch<{ match: MatchData }>('/api/matches/demo'),
        apiFetch<{ balls: BallItem[] }>('/api/matches/demo/balls?since=0'),
        apiFetch<{ leaderboard: LeaderboardEntry[] }>('/api/matches/demo/leaderboard'),
        apiFetch<{ messages: ChatItem[] }>('/api/matches/demo/chat'),
      ]);
      setMatch(matchRes.match);
      setBalls([...ballsRes.balls].reverse());
      setLeaderboard(lbRes.leaderboard);
      setChatMessages(chatRes.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load match data');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMyPredictions = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiFetch<{ predictions: PredictionItem[] }>('/api/matches/demo/predictions/me');
      setMyPredictions(res.predictions);
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    loadMyPredictions();
  }, [loadMyPredictions]);

  const handleBall = useCallback((payload: LiveBallPayload) => {
    const d = payload.data;
    setMatch((prev) =>
      prev
        ? {
            ...prev,
            currentInnings: d.innings,
            totalRuns: d.scoreboard.totalRuns,
            wickets: d.scoreboard.wickets,
            legalBalls: d.scoreboard.legalBalls,
            overs: d.scoreboard.overs,
            runRate: d.scoreboard.runRate,
            currentOver: d.over,
            currentBall: d.ball,
            lastSeq: payload.seq,
            striker: d.scoreboard.striker || prev.striker,
            nonStriker: d.scoreboard.nonStriker || prev.nonStriker,
            currentBowler: d.scoreboard.currentBowler || prev.currentBowler,
            recentBalls: d.scoreboard.recentBalls || prev.recentBalls,
          }
        : prev
    );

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
      commentaryStatus: 'pending',
      timestamp: d.timestamp,
    };

    setBalls((prev) => {
      if (prev.some((b) => b.seq === newBall.seq)) return prev;
      return [newBall, ...prev].slice(0, 100);
    });
  }, []);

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
      return [...prev, msg].slice(-60);
    });
  }, []);

  const handleLeaderboard = useCallback((entries: LeaderboardEntry[]) => {
    setLeaderboard(entries);
    loadMyPredictions();
  }, [loadMyPredictions]);

  const handleInningsSummary = useCallback((summary: string) => {
    setMatch((prev) => (prev ? { ...prev, inningsSummary: summary } : prev));
  }, []);

  const { connected } = useMatchSocket({
    matchId: 'demo',
    initialSeq: match?.lastSeq || 0,
    onBall: handleBall,
    onCommentary: handleCommentary,
    onChat: handleChat,
    onLeaderboard: handleLeaderboard,
    onInningsSummary: handleInningsSummary,
  });

  const handleAdminAction = async (action: 'start' | 'pause' | 'reset') => {
    try {
      await apiFetch('/api/matches/demo/simulate', {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      if (action === 'reset') {
        await loadInitialData();
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Admin action failed');
    }
  };

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-navy-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cricket-500 text-navy-950">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-white">
                Krikbuzz <span className="text-cricket-400">Live</span>
              </span>
              <span className="ml-2 hidden rounded-full bg-cricket-500/15 px-2 py-0.5 text-[10px] font-semibold text-cricket-400 sm:inline-block">
                AI MATCH CENTRE
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-3">
            {user ? (
              <>
                <div className="hidden items-center gap-2 text-xs text-slate-300 sm:flex">
                  {user.role === 'admin' && <Shield className="h-3.5 w-3.5 text-amber-400" />}
                  <span>{user.name}</span>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-700 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-xl border border-slate-800 px-3.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-700"
                >
                  Login
                </Link>
                <Link
                  href="/signup"
                  className="rounded-xl bg-cricket-500 px-3.5 py-1.5 text-xs font-semibold text-navy-950 hover:bg-cricket-400"
                >
                  Sign Up
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {user?.role === 'admin' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs">
            <div className="flex items-center gap-2 font-semibold text-amber-300">
              <Shield className="h-4 w-4" />
              Admin Simulator Controls
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleAdminAction('start')}
                className="inline-flex items-center gap-1 rounded-lg bg-cricket-500 px-3 py-1.5 font-semibold text-navy-950 hover:bg-cricket-400"
              >
                <Play className="h-3.5 w-3.5" /> Start
              </button>
              <button
                type="button"
                onClick={() => handleAdminAction('pause')}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 font-semibold text-slate-200 hover:bg-slate-700"
              >
                <Pause className="h-3.5 w-3.5" /> Pause
              </button>
              <button
                type="button"
                onClick={() => handleAdminAction('reset')}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-3 py-1.5 font-semibold text-rose-300 hover:bg-rose-500/30"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-800 bg-navy-900 p-12 text-center text-sm text-slate-400">
            Loading live match centre...
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center text-sm text-rose-300">
            {error}
          </div>
        ) : match ? (
          <>
            <Scoreboard match={match} connected={connected} />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-7">
                <BallFeed balls={balls} />
                <AskMatch matchId={match._id} />
              </div>

              <div className="space-y-6 lg:col-span-5">
                <PredictionPanel
                  match={match}
                  myPredictions={myPredictions}
                  onSubmitted={loadMyPredictions}
                />
                <LeaderboardPanel entries={leaderboard} />
                <FanChat matchId={match._id} messages={chatMessages} />
              </div>
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}
