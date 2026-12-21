'use client';

import { MatchData } from '@/types/match';
import { Radio, Target, TrendingUp } from 'lucide-react';

interface ScoreboardProps {
  match: MatchData;
  connected: boolean;
}

export function Scoreboard({ match, connected }: ScoreboardProps) {
  return (
    <section
      aria-label="Live Cricket Scoreboard"
      className="rounded-2xl border border-slate-800 bg-gradient-to-br from-navy-900 via-navy-900 to-navy-800 p-5 shadow-xl sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cricket-500/20 font-bold text-cricket-400">
            {match.battingTeam.slice(0, 3).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                {match.team1} vs {match.team2}
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-cricket-500/15 px-2.5 py-0.5 text-xs font-semibold text-cricket-400">
                <Radio className={`h-3 w-3 ${connected ? 'animate-pulse' : 'opacity-40'}`} />
                {match.status === 'live' ? 'LIVE' : match.status.toUpperCase()}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Innings {match.currentInnings} • {match.battingTeam} Batting • {match.bowlingTeam} Bowling
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-300">
          <div className="flex items-center gap-1.5 rounded-lg bg-slate-800/70 px-3 py-1.5">
            <TrendingUp className="h-3.5 w-3.5 text-cricket-400" />
            <span>CRR: <strong className="text-white">{match.runRate.toFixed(2)}</strong></span>
          </div>
          {match.targetScore !== null && (
            <div className="flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-3 py-1.5 text-amber-300">
              <Target className="h-3.5 w-3.5" />
              <span>
                Target: <strong>{match.targetScore}</strong>
                {match.requiredRunRate !== null && ` • RRR: ${match.requiredRunRate.toFixed(2)}`}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="flex flex-col justify-center">
          <div className="text-xs font-semibold uppercase tracking-wider text-cricket-400">
            {match.battingTeam}
          </div>
          <div className="mt-1 flex items-baseline gap-3">
            <span className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
              {match.totalRuns}/{match.wickets}
            </span>
            <span className="text-lg font-medium text-slate-400">({match.overs} ov)</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-900/70 p-3.5 text-sm">
          <div>
            <div className="text-xs text-slate-400">Striker *</div>
            <div className="mt-0.5 truncate font-semibold text-white">{match.striker}</div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Non-Striker</div>
            <div className="mt-0.5 truncate font-medium text-slate-300">{match.nonStriker}</div>
          </div>
          <div className="col-span-2 border-t border-slate-800 pt-2">
            <span className="text-xs text-slate-400">Bowler: </span>
            <span className="font-semibold text-cricket-400">{match.currentBowler}</span>
          </div>
        </div>

        <div className="flex flex-col justify-center">
          <div className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-400">
            Recent Balls
          </div>
          <div className="flex flex-wrap gap-1.5">
            {match.recentBalls.length === 0 ? (
              <span className="text-xs text-slate-500">Waiting for first delivery...</span>
            ) : (
              match.recentBalls.slice(-8).map((badge, i) => {
                const isWicket = badge === 'W';
                const isSix = badge === '6';
                const isFour = badge === '4';
                return (
                  <span
                    key={`${badge}-${i}`}
                    className={`flex h-8 min-w-[2rem] items-center justify-center rounded-lg px-2 text-xs font-bold ${
                      isWicket
                        ? 'bg-rose-500/20 text-rose-400 ring-1 ring-rose-500/40'
                        : isSix
                        ? 'bg-cricket-500/25 text-cricket-300 ring-1 ring-cricket-500/50'
                        : isFour
                        ? 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/40'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {badge}
                  </span>
                );
              })
            )}
          </div>
        </div>
      </div>

      {match.inningsSummary && (
        <div className="mt-4 rounded-xl border border-cricket-500/30 bg-cricket-500/10 p-3 text-xs text-cricket-200">
          <strong className="font-semibold text-cricket-400">INNINGS SUMMARY: </strong>
          {match.inningsSummary}
        </div>
      )}
    </section>
  );
}
