'use client';

import Link from 'next/link';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MatchStatusStrip } from '@/components/MatchStatusStrip';
import { PredictionPanel } from '@/components/predictions/PredictionPanel';
import { useAuth } from '@/context/AuthContext';
import { useMatch } from '@/context/MatchContext';
import { ArrowRight, RefreshCw, Trophy } from 'lucide-react';

export default function PredictionsPage() {
  const { user } = useAuth();
  const { match, myPredictions, loading, error, reload, loadMyPredictions } = useMatch();

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100">
      <AppHeader />

      <main id="main-content" className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-extrabold text-white">
              <Trophy className="h-6 w-6 text-amber-400" aria-hidden="true" />
              Over Predictions
            </h1>
            <p className="mt-0.5 text-xs text-slate-400">
              Predict the next over before it begins. Exact match = 10 pts, adjacent = 3 pts.
            </p>
          </div>
          <Link
            href="/leaderboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-navy-900 px-3.5 py-2 text-xs font-semibold text-cricket-400 hover:border-cricket-500/40"
          >
            View Leaderboard
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <MatchStatusStrip />

        {!user && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
            <span>Sign in to lock predictions and earn points on the live leaderboard.</span>
            <div className="flex gap-2">
              <Link
                href="/login"
                className="rounded-lg bg-amber-400 px-3 py-1.5 font-bold text-navy-950 hover:bg-amber-300"
              >
                Sign In
              </Link>
              <Link
                href="/signup"
                className="rounded-lg border border-amber-400/40 px-3 py-1.5 font-semibold text-amber-200 hover:bg-amber-400/10"
              >
                Sign Up
              </Link>
            </div>
          </div>
        )}

        {loading && !match ? (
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
        ) : match ? (
          <div className="space-y-6">
            <PredictionPanel
              match={match}
              myPredictions={myPredictions}
              onSubmitted={loadMyPredictions}
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-800 bg-navy-900/70 p-4 text-xs">
                <div className="font-bold text-cricket-400">10 Points</div>
                <div className="mt-1 text-slate-300">Exact bucket match (e.g. predicted 6–10, actual 8).</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-navy-900/70 p-4 text-xs">
                <div className="font-bold text-amber-400">3 Points</div>
                <div className="mt-1 text-slate-300">Adjacent bucket (e.g. predicted 0–5, actual 8).</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-navy-900/70 p-4 text-xs">
                <div className="font-bold text-slate-300">One Per Over</div>
                <div className="mt-1 text-slate-400">Locked strictly before the over&apos;s first delivery.</div>
              </div>
            </div>
          </div>
        ) : null}
      </main>

      <AppFooter />
    </div>
  );
}
