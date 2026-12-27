'use client';

import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { Scoreboard } from '@/components/scoreboard/Scoreboard';
import { BallFeed } from '@/components/live-feed/BallFeed';
import { useAuth } from '@/context/AuthContext';
import { useMatch } from '@/context/MatchContext';
import { Pause, Play, RefreshCw, RotateCcw, Shield, WifiOff } from 'lucide-react';

export default function LiveMatchPage() {
  const { user } = useAuth();
  const {
    match,
    balls,
    loading,
    error,
    connected,
    reconnecting,
    offline,
    reload,
    runAdminAction,
  } = useMatch();

  const handleAdmin = async (action: 'start' | 'pause' | 'reset') => {
    try {
      await runAdminAction(action);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Admin action failed');
    }
  };

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100">
      <AppHeader />

      <main id="main-content" className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-extrabold text-white">Live Match Centre</h1>
            <p className="text-xs text-slate-400">
              Real-time scoreboard, full batting &amp; bowling cards, and AI ball-by-ball commentary.
            </p>
          </div>
        </div>

        {offline && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200"
          >
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>You&apos;re offline — showing the last cached scorecard.</span>
          </div>
        )}

        {user?.role === 'admin' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs">
            <div className="flex items-center gap-2 font-semibold text-amber-300">
              <Shield className="h-4 w-4" aria-hidden="true" />
              Admin Simulator Controls
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleAdmin('start')}
                className="inline-flex items-center gap-1 rounded-lg bg-cricket-500 px-3 py-1.5 font-semibold text-navy-950 hover:bg-cricket-400"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" /> Start
              </button>
              <button
                type="button"
                onClick={() => handleAdmin('pause')}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 font-semibold text-slate-200 hover:bg-slate-700"
              >
                <Pause className="h-3.5 w-3.5" aria-hidden="true" /> Pause
              </button>
              <button
                type="button"
                onClick={() => handleAdmin('reset')}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-3 py-1.5 font-semibold text-rose-300 hover:bg-rose-500/30"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Reset
              </button>
            </div>
          </div>
        )}

        {loading && !match ? (
          <div className="space-y-6" role="status" aria-label="Loading live match">
            <div className="h-48 animate-pulse rounded-2xl border border-slate-800 bg-navy-900" />
            <div className="h-96 animate-pulse rounded-2xl border border-slate-800 bg-navy-900" />
          </div>
        ) : error ? (
          <div
            role="alert"
            className="flex flex-col items-center gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-8 text-center text-sm text-rose-300"
          >
            <p>{error}</p>
            <button
              type="button"
              onClick={reload}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/30"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : match ? (
          <>
            <Scoreboard
              match={match}
              connected={connected}
              reconnecting={reconnecting}
              offline={offline}
            />
            <BallFeed balls={balls} />
          </>
        ) : null}
      </main>

      <AppFooter />
    </div>
  );
}
