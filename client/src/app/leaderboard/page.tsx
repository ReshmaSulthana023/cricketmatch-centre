'use client';

import Link from 'next/link';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MatchStatusStrip } from '@/components/MatchStatusStrip';
import { LeaderboardPanel } from '@/components/leaderboard/LeaderboardPanel';
import { useMatch } from '@/context/MatchContext';
import { ArrowRight, Medal, RefreshCw, Trophy } from 'lucide-react';

export default function LeaderboardPage() {
  const { leaderboard, loading, error, reload } = useMatch();
  const topThree = leaderboard.slice(0, 3);

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100">
      <AppHeader />

      <main id="main-content" className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-extrabold text-white">
              <Medal className="h-6 w-6 text-cricket-400" aria-hidden="true" />
              Live Leaderboard
            </h1>
            <p className="mt-0.5 text-xs text-slate-400">
              Rankings update automatically after every completed over.
            </p>
          </div>
          <Link
            href="/predictions"
            className="inline-flex items-center gap-1.5 rounded-xl bg-cricket-500 px-3.5 py-2 text-xs font-bold text-navy-950 hover:bg-cricket-400"
          >
            Predict Next Over
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <MatchStatusStrip />

        {loading && leaderboard.length === 0 ? (
          <div className="h-72 animate-pulse rounded-2xl border border-slate-800 bg-navy-900" />
        ) : error ? (
          <div
            role="alert"
            className="flex flex-col items-center gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-8 text-center text-sm text-rose-300"
          >
            <p>{error}</p>
            <button
              type="button"
              onClick={reload}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-200"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : (
          <>
            {topThree.length > 0 && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {topThree.map((entry, idx) => (
                  <div
                    key={entry.userId}
                    className={`rounded-2xl border p-5 text-center ${
                      idx === 0
                        ? 'border-amber-500/40 bg-gradient-to-br from-amber-500/15 to-navy-900'
                        : idx === 1
                        ? 'border-slate-500/40 bg-gradient-to-br from-slate-500/10 to-navy-900'
                        : 'border-orange-500/30 bg-gradient-to-br from-orange-500/10 to-navy-900'
                    }`}
                  >
                    <Trophy
                      className={`mx-auto h-6 w-6 ${
                        idx === 0
                          ? 'text-amber-400'
                          : idx === 1
                          ? 'text-slate-300'
                          : 'text-orange-400'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="mt-2 text-xs font-semibold text-slate-400">
                      Rank #{entry.rank}
                    </div>
                    <div className="mt-1 truncate text-base font-extrabold text-white">
                      {entry.username}
                    </div>
                    <div className="mt-1 text-lg font-extrabold text-cricket-400">
                      {entry.totalPoints} pts
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {entry.correctPredictions}/{entry.totalPredictions} exact
                    </div>
                  </div>
                ))}
              </div>
            )}

            <LeaderboardPanel entries={leaderboard} />
          </>
        )}
      </main>

      <AppFooter />
    </div>
  );
}
