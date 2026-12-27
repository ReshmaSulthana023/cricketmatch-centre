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

type TabKey = 'live' | 'upcoming' | 'completed';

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
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function MatchCard({ item }: { item: ScheduleMatchItem }) {
  const countdown = item.status === 'upcoming' ? formatCountdown(item.scheduledStart) : null;

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-navy-900 p-5 shadow-lg transition hover:border-slate-700">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {item.status === 'live' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-cricket-500/15 px-2.5 py-0.5 text-[11px] font-bold text-cricket-400">
                <Radio className="h-3 w-3 animate-pulse" aria-hidden="true" />
                {item.isDemo ? 'LIVE DEMO SIMULATOR' : 'LIVE NOW'}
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
                : item.source === 'simulator'
                ? 'bg-amber-500/15 text-amber-300'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            {item.source === 'api'
              ? 'Real API'
              : item.source === 'simulator'
              ? 'Simulator'
              : 'Sample Schedule'}
          </span>
        </div>

        <p className="mt-2.5 text-xs font-medium text-slate-400">{item.seriesName}</p>
        <h3 className="mt-1 text-lg font-extrabold text-white">
          {item.team1} <span className="text-slate-500">vs</span> {item.team2}
        </h3>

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

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-3 text-[11px] text-slate-400">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
            <span className="truncate">{item.venue}</span>
          </div>
          {item.scheduledStart && (
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
              <span>{formatDateTime(item.scheduledStart)}</span>
            </div>
          )}
        </div>

        {item.isDemo && (
          <Link
            href="/live"
            className="inline-flex items-center gap-1 rounded-xl bg-cricket-500 px-3 py-1.5 text-xs font-bold text-navy-950 hover:bg-cricket-400"
          >
            Open Live Feed
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>
    </article>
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
              Browse live scores, upcoming fixtures, and recent cricket results.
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
                  Connected to <strong>CricketData.org Live API</strong>. Real international &amp; league matches are shown alongside the always-live <strong>demo</strong> simulator match.
                </span>
              ) : (
                <span>
                  <strong>No live cricket API key configured yet.</strong> Showing the always-live simulated <code>demo</code> match plus sample upcoming fixtures. To pull real live &amp; scheduled matches worldwide, get a free key at{' '}
                  <a
                    href="https://cricketdata.org/"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold underline"
                  >
                    cricketdata.org
                  </a>
                  , set <code>CRICKET_API_KEY</code> in <code>.env</code>, and restart the backend.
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
          className="inline-flex rounded-2xl border border-slate-800 bg-navy-900 p-1"
        >
          {(
            [
              { key: 'live', label: `Live (${data?.live.length ?? 0})` },
              { key: 'upcoming', label: `Upcoming (${data?.upcoming.length ?? 0})` },
              { key: 'completed', label: `Completed (${data?.completed.length ?? 0})` },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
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
          <div className="rounded-2xl border border-dashed border-slate-800 p-10 text-center text-sm text-slate-400">
            No {tab} matches found right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {list.map((item) => (
              <MatchCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </main>

      <AppFooter />
    </div>
  );
}
