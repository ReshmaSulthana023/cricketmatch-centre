'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { apiFetch } from '@/services/api';
import { MatchScheduleResponse, ScheduleMatchItem } from '@/types/match';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Radio,
  RefreshCw,
} from 'lucide-react';

type TabKey = 'live' | 'today' | 'tomorrow' | 'upcoming' | 'completed';

function formatCountdown(iso: string | null): string | null {
  if (!iso) return null;
  const target = new Date(iso).getTime();
  const diff = target - Date.now();
  if (diff <= 0) return 'Starting soon';
  const mins = Math.floor(diff / 60_000);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);
  if (days >= 1) return `In ${days}d ${hours % 24}h`;
  if (hours >= 1) return `In ${hours}h ${mins % 60}m`;
  return `In ${mins}m`;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return 'Time TBC';
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }) + ' IST';
}

function MatchCard({ item }: { item: ScheduleMatchItem }) {
  const countdown = item.status === 'upcoming' ? formatCountdown(item.scheduledStart) : null;

  return (
    <Link
      href={`/matches/${encodeURIComponent(item.id)}`}
      className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-navy-900 p-5 shadow-lg transition hover:-translate-y-0.5 hover:border-cricket-500/50 hover:shadow-xl"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {item.status === 'live' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-cricket-500/15 px-2.5 py-0.5 text-[11px] font-bold text-cricket-400">
                <Radio className="h-3 w-3 animate-pulse" aria-hidden="true" />
                LIVE NOW
              </span>
            ) : item.status === 'upcoming' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-bold text-sky-300">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {countdown || 'UPCOMING'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-bold text-slate-300">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                COMPLETED
              </span>
            )}

            <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-300">
              {item.matchFormat}
            </span>
          </div>

          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              item.source === 'api'
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            {item.source === 'api' ? 'Live API' : 'Verified Schedule'}
          </span>
        </div>

        <p className="mt-2.5 text-xs font-medium text-slate-400">{item.seriesName}</p>
        <h3 className="mt-1 text-lg font-extrabold text-white">
          {item.team1} <span className="text-slate-500">vs</span> {item.team2}
        </h3>

        {item.scheduledStart && (
          <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-sky-500/25 bg-sky-500/10 px-2.5 py-1 text-xs font-semibold text-sky-300">
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{formatDateTime(item.scheduledStart)}</span>
          </div>
        )}

        {item.scores.length > 0 && (
          <div className="mt-3 space-y-1.5 rounded-xl bg-slate-950/70 p-3 text-xs">
            {item.scores.map((sc, i) => (
              <div key={i} className="flex items-center justify-between gap-2">
                <span className="truncate text-slate-300">{sc.inning}</span>
                <span className="shrink-0 font-bold text-white">
                  {sc.runs}/{sc.wickets} <span className="font-normal text-slate-400">({sc.overs} ov)</span>
                </span>
              </div>
            ))}
          </div>
        )}

        <p className="mt-3 text-xs text-slate-300">{item.statusText}</p>
      </div>

      <div className="mt-4 space-y-1 border-t border-slate-800/80 pt-3 text-[11px] text-slate-400">
        <div className="flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
          <span className="truncate">{item.venue}</span>
        </div>
        <div className="flex items-center justify-between pt-1">
          {item.scheduledStart ? (
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
              <span>{formatDateTime(item.scheduledStart)}</span>
            </div>
          ) : (
            <span />
          )}
          <span className="inline-flex items-center gap-1 font-semibold text-cricket-400 group-hover:translate-x-0.5 transition">
            Scorecard &amp; Details
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export default function MatchesSchedulePage() {
  const [data, setData] = useState<MatchScheduleResponse | null>(null);
  const [tab, setTab] = useState<TabKey>('live');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadSchedule = useCallback(async (force = false) => {
    try {
      setError('');
      if (force) setRefreshing(true);
      else setLoading(true);
      const res = await apiFetch<MatchScheduleResponse>(
        `/api/matches/schedule${force ? '?refresh=true' : ''}`
      );
      setData(res);
      if (!force) {
        if (res.live.length > 0) setTab('live');
        else if (res.today.length > 0) setTab('today');
        else if (res.tomorrow.length > 0) setTab('tomorrow');
        else setTab('upcoming');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load match schedule');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadSchedule(false);
  }, [loadSchedule]);

  const list = data ? data[tab] : [];

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100">
      <AppHeader />

      <main id="main-content" className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-extrabold text-white">
              <Calendar className="h-6 w-6 text-cricket-400" aria-hidden="true" />
              Live &amp; Scheduled Matches
            </h1>
            <p className="mt-0.5 text-xs text-slate-400">
              Real live matches, today&apos;s fixtures, tomorrow&apos;s schedule, and recent results.
            </p>
          </div>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => loadSchedule(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-navy-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cricket-500/50 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {/* Data Source Transparency Banner */}
        {data && (
          <div
            role="status"
            className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs ${
              data.dataSource === 'cricketdata-api'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
            }`}
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              {data.dataSource === 'cricketdata-api' ? (
                <span>
                  Connected to <strong>CricketData.org Live API</strong>. Only real in-progress matches appear under <strong>Live</strong>.
                </span>
              ) : (
                <span>
                  Showing verified schedule for <strong>Today (Dec 27) &amp; Tomorrow (Dec 28, 2026)</strong>. For automatic ball-by-ball live scores of real matches, add a free <code>CRICKET_API_KEY</code> from{' '}
                  <a
                    href="https://cricketdata.org/"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold underline"
                  >
                    cricketdata.org
                  </a>{' '}
                  to <code>.env</code> and restart the backend.
                </span>
              )}
              {data.apiError && (
                <p className="mt-1 text-[11px] text-rose-300">API note: {data.apiError}</p>
              )}
            </div>
          </div>
        )}

        {/* Filter Tabs */}
        <div
          role="tablist"
          aria-label="Match schedule filters"
          className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-800 bg-navy-900 p-1.5"
        >
          {(
            [
              { key: 'live', label: `Live (${data?.live.length ?? 0})` },
              { key: 'today', label: `Today (${data?.today.length ?? 0})` },
              { key: 'tomorrow', label: `Tomorrow (${data?.tomorrow.length ?? 0})` },
              { key: 'upcoming', label: `All Scheduled (${data?.upcoming.length ?? 0})` },
              { key: 'completed', label: `Completed (${data?.completed.length ?? 0})` },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                tab === t.key
                  ? 'bg-cricket-500 text-navy-950'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2" role="status" aria-label="Loading schedule">
            <div className="h-52 animate-pulse rounded-2xl border border-slate-800 bg-navy-900" />
            <div className="h-52 animate-pulse rounded-2xl border border-slate-800 bg-navy-900" />
          </div>
        ) : error ? (
          <div
            role="alert"
            className="flex flex-col items-center gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-8 text-center text-sm text-rose-300"
          >
            <p>{error}</p>
            <button
              type="button"
              onClick={() => loadSchedule(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-200"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-navy-900/50 p-10 text-center">
            <div className="text-base font-bold text-white">
              {tab === 'live'
                ? 'No live matches are going on right now'
                : `No ${tab} matches scheduled right now`}
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {tab === 'live'
                ? 'Check out the matches scheduled for today and tomorrow below.'
                : 'Refresh later or switch tabs to browse other fixtures.'}
            </p>
            {tab === 'live' && (
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setTab('today')}
                  className="rounded-xl bg-cricket-500 px-4 py-2 text-xs font-bold text-navy-950 hover:bg-cricket-400"
                >
                  Today&apos;s Matches ({data?.today.length ?? 0})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('tomorrow')}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Tomorrow&apos;s Matches ({data?.tomorrow.length ?? 0})
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {list.map((item) => (
              <MatchCard key={item.id} item={item} />
            ))}
          </div>
        )}

        {/* Separate subtle note pointing to the always-on demo simulator */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-navy-900/60 px-4 py-3 text-xs text-slate-400">
          <span>
            Want to test real-time ball-by-ball WebSocket updates, predictions, and AI commentary right now?
          </span>
          <Link
            href="/live"
            className="inline-flex items-center gap-1 font-semibold text-cricket-400 hover:underline"
          >
            Open Demo Match Simulator
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </main>

      <AppFooter />
    </div>
  );
}
