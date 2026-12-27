'use client';

import Link from 'next/link';
import { useMatch } from '@/context/MatchContext';
import { ArrowRight, Radio, WifiOff } from 'lucide-react';

export function MatchStatusStrip() {
  const { match, connected, reconnecting, offline } = useMatch();

  if (!match) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-navy-900/90 px-4 py-3 text-xs">
      <div className="flex flex-wrap items-center gap-3">
        {offline ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 font-semibold text-amber-300">
            <WifiOff className="h-3 w-3" aria-hidden="true" />
            OFFLINE
          </span>
        ) : (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold ${
              connected
                ? 'bg-cricket-500/15 text-cricket-400'
                : 'bg-amber-500/15 text-amber-300'
            }`}
          >
            <Radio
              aria-hidden="true"
              className={`h-3 w-3 ${connected ? 'animate-pulse' : 'opacity-60'}`}
            />
            {reconnecting ? 'RECONNECTING' : match.status === 'live' ? 'LIVE' : match.status.toUpperCase()}
          </span>
        )}
        <span className="font-bold text-white">
          {match.team1} vs {match.team2}
        </span>
        <span className="text-slate-300">
          {match.battingTeam}{' '}
          <strong className="text-white">
            {match.totalRuns}/{match.wickets}
          </strong>{' '}
          ({match.overs} ov) • CRR {match.runRate.toFixed(2)}
        </span>
      </div>

      <Link
        href="/live"
        className="inline-flex items-center gap-1 font-semibold text-cricket-400 hover:underline"
      >
        Open Live Match
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </div>
  );
}
