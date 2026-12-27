'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { apiFetch } from '@/services/api';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Radio,
  RefreshCw,
  Trophy,
} from 'lucide-react';

interface ApiBattingEntry {
  batsman: string;
  dismissal: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
}

interface ApiBowlingEntry {
  bowler: string;
  overs: number;
  maidens: number;
  runs: number;
  wickets: number;
  economy: number;
}

interface ApiInningsScorecard {
  inning: string;
  batting: ApiBattingEntry[];
  bowling: ApiBowlingEntry[];
  extras?: string;
  totals?: string;
}

interface ScoreInnings {
  inning: string;
  runs: number;
  wickets: number;
  overs: number;
}

interface MatchDetail {
  _id: string;
  team1: string;
  team2: string;
  status: 'live' | 'upcoming' | 'paused' | 'completed';
  source?: 'simulator' | 'api' | 'manual';
  seriesName?: string;
  matchFormat?: 'T20' | 'ODI' | 'Test';
  venue?: string;
  scheduledStart?: string | null;
  statusText?: string;
  tossWinner?: string;
  tossChoice?: string;
  matchWinner?: string;
  scores?: ScoreInnings[];
  scorecard?: ApiInningsScorecard[];
  totalRuns?: number;
  wickets?: number;
  overs?: string;
  runRate?: number;
  requiredRunRate?: number | null;
  targetScore?: number | null;
  battingTeam?: string;
  bowlingTeam?: string;
  striker?: string;
  nonStriker?: string;
  currentBowler?: string;
  batters?: Array<{
    name: string;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    isOut: boolean;
  }>;
  bowlers?: Array<{
    name: string;
    overs: number;
    balls: number;
    runsConceded: number;
    wickets: number;
  }>;
  apiError?: string;
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return 'Time TBC';
  return (
    new Date(iso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }) + ' IST'
  );
}

export default function MatchDetailsPage() {
  const params = useParams<{ id: string }>();
  const matchId = decodeURIComponent(params?.id || '');

  const [match, setMatch] = useState<MatchDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadMatch = useCallback(
    async (isRefresh = false) => {
      if (!matchId) return;
      try {
        setError('');
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        const res = await apiFetch<{ match: MatchDetail }>(
          `/api/matches/${encodeURIComponent(matchId)}`
        );
        setMatch(res.match);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load match details');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [matchId]
  );

  useEffect(() => {
    void loadMatch(false);
  }, [loadMatch]);

  const hasApiScorecard = Boolean(match?.scorecard && match.scorecard.length > 0);
  const hasDbScorecard = Boolean(
    (match?.batters && match.batters.length > 0) ||
      (match?.bowlers && match.bowlers.length > 0)
  );

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100">
      <AppHeader />

      <main id="main-content" className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/matches"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Matches
          </Link>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => loadMatch(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-navy-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cricket-500/50 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing...' : 'Refresh Scorecard'}
          </button>
        </div>

        {loading ? (
          <div className="space-y-4">
            <div className="h-48 animate-pulse rounded-3xl border border-slate-800 bg-navy-900" />
            <div className="h-64 animate-pulse rounded-3xl border border-slate-800 bg-navy-900" />
          </div>
        ) : error || !match ? (
          <div className="rounded-3xl border border-rose-500/30 bg-rose-500/10 p-8 text-center text-sm text-rose-300">
            <p>{error || 'Match not found.'}</p>
            <Link
              href="/matches"
              className="mt-4 inline-block rounded-xl bg-slate-800 px-4 py-2 text-xs font-semibold text-white"
            >
              Return to Matches
            </Link>
          </div>
        ) : (
          <>
            {/* Match Summary Header */}
            <section className="rounded-3xl border border-slate-800 bg-gradient-to-br from-navy-900 via-navy-900 to-emerald-950/30 p-6 shadow-xl">
              <div className="flex flex-wrap items-center gap-2">
                {match.status === 'live' ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-cricket-500/15 px-3 py-1 text-xs font-bold text-cricket-400">
                    <Radio className="h-3.5 w-3.5 animate-pulse" />
                    LIVE
                  </span>
                ) : match.status === 'upcoming' ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-3 py-1 text-xs font-bold text-sky-300">
                    <Clock className="h-3.5 w-3.5" />
                    SCHEDULED
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-800 px-3 py-1 text-xs font-bold text-slate-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    COMPLETED
                  </span>
                )}

                {match.matchFormat && (
                  <span className="rounded-md bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-300">
                    {match.matchFormat}
                  </span>
                )}
              </div>

              {match.seriesName && (
                <p className="mt-3 text-xs font-medium text-slate-400">{match.seriesName}</p>
              )}

              <h1 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">
                {match.team1} <span className="text-slate-500">vs</span> {match.team2}
              </h1>

              {/* Innings Scores */}
              {match.scores && match.scores.length > 0 ? (
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {match.scores.map((sc, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950/70 px-4 py-3"
                    >
                      <span className="text-xs font-semibold text-slate-300">{sc.inning}</span>
                      <span className="text-lg font-extrabold text-white">
                        {sc.runs}/{sc.wickets}{' '}
                        <span className="text-xs font-normal text-slate-400">({sc.overs} ov)</span>
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                match.totalRuns !== undefined &&
                match.overs &&
                (match.totalRuns > 0 || match.overs !== '0.0') && (
                  <div className="mt-4 inline-flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-950/70 px-4 py-3">
                    <span className="text-xs font-semibold text-slate-300">
                      {match.battingTeam}
                    </span>
                    <span className="text-lg font-extrabold text-white">
                      {match.totalRuns}/{match.wickets} ({match.overs} ov)
                    </span>
                    {match.runRate !== undefined && (
                      <span className="text-xs text-slate-400">CRR: {match.runRate}</span>
                    )}
                  </div>
                )
              )}

              {match.statusText && (
                <p className="mt-4 text-sm font-medium text-cricket-300">{match.statusText}</p>
              )}

              <div className="mt-4 grid grid-cols-1 gap-2 border-t border-slate-800/80 pt-4 text-xs text-slate-300 sm:grid-cols-2">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 shrink-0 text-slate-500" />
                  <span>{match.venue || 'Venue TBC'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 shrink-0 text-slate-500" />
                  <span>{formatDateTime(match.scheduledStart)}</span>
                </div>
                {match.tossWinner && (
                  <div className="flex items-center gap-2">
                    <Info className="h-4 w-4 shrink-0 text-amber-400" />
                    <span>
                      Toss: <strong>{match.tossWinner}</strong>
                      {match.tossChoice ? ` elected to ${match.tossChoice}` : ''}
                    </span>
                  </div>
                )}
                {match.matchWinner && (
                  <div className="flex items-center gap-2">
                    <Trophy className="h-4 w-4 shrink-0 text-cricket-400" />
                    <span>
                      Winner: <strong className="text-white">{match.matchWinner}</strong>
                    </span>
                  </div>
                )}
              </div>
            </section>

            {/* Full API Scorecard */}
            {hasApiScorecard &&
              match.scorecard!.map((inn, idx) => (
                <section
                  key={idx}
                  className="space-y-5 rounded-3xl border border-slate-800 bg-navy-900 p-5 shadow-lg sm:p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <h2 className="text-base font-extrabold text-white">{inn.inning}</h2>
                    {inn.totals && (
                      <span className="rounded-full bg-cricket-500/15 px-3 py-1 text-xs font-bold text-cricket-300">
                        {inn.totals}
                      </span>
                    )}
                  </div>

                  {/* Batting Table */}
                  {inn.batting.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                            <th className="py-2 pr-3">Batter</th>
                            <th className="py-2 pr-3">Dismissal</th>
                            <th className="py-2 px-2 text-right">R</th>
                            <th className="py-2 px-2 text-right">B</th>
                            <th className="py-2 px-2 text-right">4s</th>
                            <th className="py-2 px-2 text-right">6s</th>
                            <th className="py-2 pl-2 text-right">SR</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {inn.batting.map((b, i) => (
                            <tr key={i} className="hover:bg-slate-900/60">
                              <td className="py-2.5 pr-3 font-semibold text-white">{b.batsman}</td>
                              <td className="py-2.5 pr-3 text-slate-400">{b.dismissal}</td>
                              <td className="py-2.5 px-2 text-right font-bold text-white">
                                {b.runs}
                              </td>
                              <td className="py-2.5 px-2 text-right text-slate-300">{b.balls}</td>
                              <td className="py-2.5 px-2 text-right text-slate-300">{b.fours}</td>
                              <td className="py-2.5 px-2 text-right text-slate-300">{b.sixes}</td>
                              <td className="py-2.5 pl-2 text-right text-slate-400">
                                {b.strikeRate.toFixed(1)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {inn.extras && (
                        <p className="mt-2 text-[11px] text-slate-400">Extras: {inn.extras}</p>
                      )}
                    </div>
                  )}

                  {/* Bowling Table */}
                  {inn.bowling.length > 0 && (
                    <div className="overflow-x-auto border-t border-slate-800 pt-4">
                      <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                        Bowling
                      </h3>
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                            <th className="py-2 pr-3">Bowler</th>
                            <th className="py-2 px-2 text-right">O</th>
                            <th className="py-2 px-2 text-right">M</th>
                            <th className="py-2 px-2 text-right">R</th>
                            <th className="py-2 px-2 text-right">W</th>
                            <th className="py-2 pl-2 text-right">ECO</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {inn.bowling.map((bw, i) => (
                            <tr key={i} className="hover:bg-slate-900/60">
                              <td className="py-2.5 pr-3 font-semibold text-white">{bw.bowler}</td>
                              <td className="py-2.5 px-2 text-right text-slate-300">{bw.overs}</td>
                              <td className="py-2.5 px-2 text-right text-slate-300">{bw.maidens}</td>
                              <td className="py-2.5 px-2 text-right text-slate-300">{bw.runs}</td>
                              <td className="py-2.5 px-2 text-right font-bold text-cricket-400">
                                {bw.wickets}
                              </td>
                              <td className="py-2.5 pl-2 text-right text-slate-400">
                                {bw.economy.toFixed(2)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              ))}

            {/* DB Scorecard (for simulator / DB matches) */}
            {!hasApiScorecard && hasDbScorecard && (
              <section className="space-y-5 rounded-3xl border border-slate-800 bg-navy-900 p-5 shadow-lg sm:p-6">
                <h2 className="border-b border-slate-800 pb-3 text-base font-extrabold text-white">
                  {match.battingTeam} Scorecard
                </h2>
                {match.batters && match.batters.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                          <th className="py-2 pr-3">Batter</th>
                          <th className="py-2 px-2 text-right">R</th>
                          <th className="py-2 px-2 text-right">B</th>
                          <th className="py-2 px-2 text-right">4s</th>
                          <th className="py-2 px-2 text-right">6s</th>
                          <th className="py-2 pl-2 text-right">SR</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {match.batters.map((b, i) => (
                          <tr key={i}>
                            <td className="py-2.5 pr-3 font-semibold text-white">
                              {b.name} {!b.isOut && <span className="text-cricket-400">*</span>}
                            </td>
                            <td className="py-2.5 px-2 text-right font-bold text-white">
                              {b.runs}
                            </td>
                            <td className="py-2.5 px-2 text-right text-slate-300">{b.balls}</td>
                            <td className="py-2.5 px-2 text-right text-slate-300">{b.fours}</td>
                            <td className="py-2.5 px-2 text-right text-slate-300">{b.sixes}</td>
                            <td className="py-2.5 pl-2 text-right text-slate-400">
                              {b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : '0.0'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {match.bowlers && match.bowlers.length > 0 && (
                  <div className="overflow-x-auto border-t border-slate-800 pt-4">
                    <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                      {match.bowlingTeam} Bowling
                    </h3>
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                          <th className="py-2 pr-3">Bowler</th>
                          <th className="py-2 px-2 text-right">O</th>
                          <th className="py-2 px-2 text-right">R</th>
                          <th className="py-2 pl-2 text-right">W</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {match.bowlers.map((bw, i) => (
                          <tr key={i}>
                            <td className="py-2.5 pr-3 font-semibold text-white">{bw.name}</td>
                            <td className="py-2.5 px-2 text-right text-slate-300">
                              {bw.overs}.{bw.balls % 6}
                            </td>
                            <td className="py-2.5 px-2 text-right text-slate-300">
                              {bw.runsConceded}
                            </td>
                            <td className="py-2.5 pl-2 text-right font-bold text-cricket-400">
                              {bw.wickets}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {/* Empty scorecard state for upcoming / not-yet-published matches */}
            {!hasApiScorecard && !hasDbScorecard && (
              <section className="rounded-3xl border border-dashed border-slate-800 bg-navy-900/60 p-8 text-center">
                <p className="text-sm font-bold text-white">
                  {match.status === 'upcoming'
                    ? 'Full scorecard will appear once the match starts'
                    : 'Detailed ball-by-ball scorecard is not available from the API for this fixture yet'}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {match.apiError
                    ? `API note: ${match.apiError}`
                    : 'Check back at match start time or click Refresh Scorecard above.'}
                </p>
              </section>
            )}
          </>
        )}
      </main>

      <AppFooter />
    </div>
  );
}
