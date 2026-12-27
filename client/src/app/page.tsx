'use client';

import Link from 'next/link';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { useAuth } from '@/context/AuthContext';
import { useMatch } from '@/context/MatchContext';
import {
  ArrowRight,
  Bot,
  Calendar,
  Heart,
  Medal,
  MessageSquare,
  Radio,
  ShieldCheck,
  Sparkles,
  Trophy,
  User as UserIcon,
  WifiOff,
  Zap,
} from 'lucide-react';

const FEATURES = [
  {
    href: '/matches',
    title: 'Matches & Schedule',
    description:
      'Browse real live matches, upcoming scheduled fixtures with countdowns & venues, and completed results.',
    cta: 'View Schedule',
    icon: Calendar,
    accent: 'from-blue-500/20 to-indigo-500/10 border-blue-500/30',
    iconColor: 'text-blue-400 bg-blue-500/15',
  },
  {
    href: '/live',
    title: 'Live Match Centre',
    description:
      'Real-time scoreboard, full batting & bowling scorecard, recent deliveries, and live AI ball-by-ball commentary.',
    cta: 'Watch Live',
    icon: Radio,
    accent: 'from-emerald-500/20 to-teal-500/10 border-emerald-500/30',
    iconColor: 'text-emerald-400 bg-emerald-500/15',
  },
  {
    href: '/predictions',
    title: 'Over Predictions',
    description:
      'Predict the run bucket (0–5, 6–10, 11+) before each over starts. Score 10 pts exact, 3 pts adjacent.',
    cta: 'Make Prediction',
    icon: Trophy,
    accent: 'from-amber-500/20 to-orange-500/10 border-amber-500/30',
    iconColor: 'text-amber-400 bg-amber-500/15',
  },
  {
    href: '/leaderboard',
    title: 'Live Leaderboard',
    description:
      'Track top-ranked cricket fans in real time with podium standings, exact hit counts, and total points.',
    cta: 'View Rankings',
    icon: Medal,
    accent: 'from-sky-500/20 to-blue-500/10 border-sky-500/30',
    iconColor: 'text-sky-400 bg-sky-500/15',
  },
  {
    href: '/chat',
    title: 'Fan Chat',
    description:
      'Join live match conversations with fellow fans, protected by AI moderation and smart rate limits.',
    cta: 'Open Chat',
    icon: MessageSquare,
    accent: 'from-violet-500/20 to-purple-500/10 border-violet-500/30',
    iconColor: 'text-violet-400 bg-violet-500/15',
  },
  {
    href: '/ask',
    title: 'Ask the Match AI',
    description:
      'Ask typed or voice questions like "Who is the top scorer?" — grounded strictly in live match data.',
    cta: 'Ask AI',
    icon: Bot,
    accent: 'from-cyan-500/20 to-emerald-500/10 border-cyan-500/30',
    iconColor: 'text-cyan-400 bg-cyan-500/15',
  },
  {
    href: '/profile',
    title: 'Fan Profile',
    description:
      'Manage your account details, favorite cricket team, favorite player, format, bio, and prediction stats.',
    cta: 'Open Profile',
    icon: UserIcon,
    accent: 'from-rose-500/20 to-pink-500/10 border-rose-500/30',
    iconColor: 'text-rose-400 bg-rose-500/15',
  },
];

export default function HomePage() {
  const { user } = useAuth();
  const { match, connected, offline, loading } = useMatch();

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100">
      <AppHeader />

      <main id="main-content" className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6 lg:py-10">
        {offline && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200"
          >
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>You&apos;re offline — showing cached match details.</span>
          </div>
        )}

        {/* Hero Section */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-navy-900 via-navy-900 to-emerald-950/40 p-6 shadow-2xl sm:p-10">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-cricket-500/30 bg-cricket-500/10 px-3 py-1 text-xs font-semibold text-cricket-300">
                <Radio
                  className={`h-3.5 w-3.5 ${connected ? 'animate-pulse text-cricket-400' : 'text-amber-400'}`}
                  aria-hidden="true"
                />
                {connected ? 'LIVE BALL-BY-BALL FEED ACTIVE' : 'REAL-TIME MATCH CENTRE'}
              </div>

              <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
                Every ball. Every thrill.{' '}
                <span className="text-cricket-400">Powered by AI.</span>
              </h1>

              <p className="max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                {user
                  ? `Welcome back, ${user.name}! Pick a feature below to jump into live commentary, over predictions, fan chat, or your cricket profile.`
                  : 'Follow live cricket with sub-second WebSocket updates, missed-ball catch-up, over predictions, AI-moderated chat, and grounded match Q&A.'}
              </p>

              {user && (user.favoriteTeam || user.favoritePlayer) && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {user.favoriteTeam && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1 text-slate-200">
                      <Heart className="h-3 w-3 text-rose-400" aria-hidden="true" />
                      Team: <strong className="text-white">{user.favoriteTeam}</strong>
                    </span>
                  )}
                  {user.favoritePlayer && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1 text-slate-200">
                      <Sparkles className="h-3 w-3 text-amber-400" aria-hidden="true" />
                      Player: <strong className="text-white">{user.favoritePlayer}</strong>
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/live"
                  className="inline-flex items-center gap-2 rounded-xl bg-cricket-500 px-5 py-3 text-sm font-bold text-navy-950 shadow-lg shadow-cricket-500/20 transition hover:bg-cricket-400"
                >
                  <Radio className="h-4 w-4" aria-hidden="true" />
                  Watch Live Match
                </Link>
                {user ? (
                  <Link
                    href="/profile"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-navy-900 px-5 py-3 text-sm font-semibold text-white transition hover:border-slate-600 hover:bg-slate-800"
                  >
                    <UserIcon className="h-4 w-4 text-cricket-400" aria-hidden="true" />
                    My Profile
                  </Link>
                ) : (
                  <>
                    <Link
                      href="/signup"
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-navy-900 px-5 py-3 text-sm font-semibold text-white transition hover:border-slate-600 hover:bg-slate-800"
                    >
                      Create Free Account
                    </Link>
                    <Link
                      href="/login"
                      className="rounded-xl px-4 py-3 text-sm font-semibold text-slate-300 hover:text-white"
                    >
                      Sign In
                    </Link>
                  </>
                )}
              </div>
            </div>

            {/* Live Match Snapshot Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-700/70 bg-navy-950/80 p-5 shadow-xl backdrop-blur">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold uppercase tracking-wider text-slate-400">
                    Featured Live Match
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-cricket-500/15 px-2.5 py-0.5 font-bold text-cricket-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-cricket-400 animate-pulse" />
                    LIVE
                  </span>
                </div>

                {loading && !match ? (
                  <div className="mt-4 h-36 animate-pulse rounded-xl bg-navy-900" />
                ) : match ? (
                  <>
                    <div className="mt-3 text-lg font-bold text-white">
                      {match.team1} vs {match.team2}
                    </div>
                    <div className="mt-1 text-xs text-slate-400">
                      Innings {match.currentInnings} • {match.battingTeam} Batting
                    </div>

                    <div className="mt-4 flex items-baseline gap-3">
                      <span className="text-4xl font-extrabold text-white">
                        {match.totalRuns}/{match.wickets}
                      </span>
                      <span className="text-base text-slate-400">({match.overs} ov)</span>
                      <span className="ml-auto rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-semibold text-cricket-300">
                        CRR {match.runRate.toFixed(2)}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-navy-900/90 p-3 text-xs">
                      <div className="truncate">
                        <span className="text-slate-400">Bat: </span>
                        <span className="font-semibold text-white">{match.striker} *</span>
                      </div>
                      <div className="truncate text-right">
                        <span className="text-slate-400">Bowl: </span>
                        <span className="font-semibold text-cricket-400">{match.currentBowler}</span>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex gap-1.5">
                        {match.recentBalls.slice(-6).map((b, i) => (
                          <span
                            key={`${b}-${i}`}
                            className={`flex h-7 min-w-[1.75rem] items-center justify-center rounded-md px-1.5 text-[11px] font-bold ${
                              b === 'W'
                                ? 'bg-rose-500/20 text-rose-400'
                                : b === '6'
                                ? 'bg-cricket-500/25 text-cricket-300'
                                : b === '4'
                                ? 'bg-sky-500/20 text-sky-300'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {b}
                          </span>
                        ))}
                      </div>
                      <Link
                        href="/live"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-cricket-400 hover:underline"
                      >
                        Full Scorecard
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </>
                ) : (
                  <p className="mt-4 text-xs text-slate-400">
                    Connect the backend server to see live match updates.
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Feature Launcher Section — Separate button for every feature */}
        <section aria-labelledby="features-heading" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="features-heading" className="text-xl font-extrabold text-white sm:text-2xl">
                Explore Features
              </h2>
              <p className="mt-1 text-xs text-slate-400 sm:text-sm">
                Select any feature below to open its dedicated view.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <Link
                  key={f.href}
                  href={f.href}
                  className={`group flex flex-col justify-between rounded-2xl border bg-gradient-to-br p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-xl ${f.accent}`}
                >
                  <div>
                    <div
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${f.iconColor}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-base font-bold text-white">{f.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                      {f.description}
                    </p>
                  </div>

                  <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-white group-hover:text-cricket-300">
                    {f.cta}
                    <ArrowRight
                      className="h-3.5 w-3.5 transition group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Platform Highlights */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-navy-900/70 p-5">
            <Zap className="h-5 w-5 text-cricket-400" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-bold text-white">Sub-Second Realtime Sync</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Native WebSocket fan-out with sequence-based catch-up so reconnecting fans never miss a ball.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-navy-900/70 p-5">
            <Sparkles className="h-5 w-5 text-amber-400" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-bold text-white">Grounded Match AI</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Ball commentary and Q&amp;A rely strictly on verified match facts — never inventing numbers.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-navy-900/70 p-5">
            <ShieldCheck className="h-5 w-5 text-sky-400" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-bold text-white">Safe, Moderated Community</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              JWT-authenticated roles, AI-moderated fan chat, rate limiting, and customizable fan profiles.
            </p>
          </div>
        </section>
      </main>

      <AppFooter />
    </div>
  );
}
