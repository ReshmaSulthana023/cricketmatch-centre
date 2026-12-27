'use client';

import { useState } from 'react';
import { MatchData } from '@/types/match';
import { ChevronDown, ChevronUp, Radio, Sparkles, Target, TrendingUp, WifiOff } from 'lucide-react';

interface ScoreboardProps {
  match: MatchData;
  connected: boolean;
  reconnecting?: boolean;
  offline?: boolean;
}

export function Scoreboard({ match, connected, reconnecting = false, offline = false }: ScoreboardProps) {
  const [showScorecard, setShowScorecard] = useState(false);

  return (
    <section
      aria-label="Live Cricket Scoreboard"
      className="rounded-2xl border border-slate-800 bg-gradient-to-br from-navy-900 via-navy-900 to-navy-800 p-5 shadow-xl sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-cricket-500/20 font-bold text-cricket-400"
          >
            {match.battingTeam.slice(0, 3).toUpperCase()}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                {match.team1} vs {match.team2}
              </h1>
              {(match.source === 'simulator' || match._id === 'demo') && (
                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                  DEMO SIMULATOR
                </span>
              )}
              {offline ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                  <WifiOff className="h-3 w-3" aria-hidden="true" />
                  OFFLINE
                </span>
              ) : (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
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
            </div>
            <p className="text-xs text-slate-400">
              Innings {match.currentInnings} • {match.battingTeam} Batting • {match.bowlingTeam} Bowling
              {match.firstInningsScore && ` • 1st Inn: ${match.firstInningsScore}`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
          <div className="flex items-center gap-1.5 rounded-lg bg-slate-800/70 px-3 py-1.5">
            <TrendingUp className="h-3.5 w-3.5 text-cricket-400" aria-hidden="true" />
            <span>
              CRR: <strong className="text-white">{match.runRate.toFixed(2)}</strong>
            </span>
          </div>
          {match.targetScore !== null && (
            <div className="flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-3 py-1.5 text-amber-300">
              <Target className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Target: <strong>{match.targetScore}</strong>
                {match.requiredRunRate !== null && ` • RRR: ${match.requiredRunRate.toFixed(2)}`}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="flex flex-col justify-center" aria-live="polite" aria-atomic="true">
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
          <div className="flex flex-wrap gap-1.5" aria-label="Recent deliveries">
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

      {/* Collapsible Full Batting & Bowling Scorecard */}
      {(match.batters?.length > 0 || match.bowlers?.length > 0) && (
        <div className="mt-4 border-t border-slate-800 pt-3">
          <button
            type="button"
            onClick={() => setShowScorecard((s) => !s)}
            aria-expanded={showScorecard}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            {showScorecard ? (
              <ChevronUp className="h-4 w-4 text-cricket-400" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 text-cricket-400" aria-hidden="true" />
            )}
            {showScorecard ? 'Hide Full Scorecard' : 'View Full Scorecard (Batting & Bowling)'}
          </button>

          {showScorecard && (
            <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/60">
                <table className="w-full text-left text-xs">
                  <caption className="sr-only">Batting scorecard</caption>
                  <thead className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                    <tr>
                      <th className="px-3 py-2">Batter</th>
                      <th className="px-2 py-2 text-right">R</th>
                      <th className="px-2 py-2 text-right">B</th>
                      <th className="px-2 py-2 text-right">4s</th>
                      <th className="px-2 py-2 text-right">6s</th>
                      <th className="px-3 py-2 text-right">SR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {match.batters.map((b) => {
                      const sr = b.balls > 0 ? ((b.runs * 100) / b.balls).toFixed(1) : '0.0';
                      const isStriker = b.name === match.striker && !b.isOut;
                      return (
                        <tr key={b.name} className={isStriker ? 'bg-cricket-500/10' : ''}>
                          <td className="px-3 py-2 font-medium text-white">
                            {b.name}
                            {isStriker && <span className="text-cricket-400"> *</span>}
                            {b.isOut && <span className="ml-1.5 text-[10px] text-rose-400">out</span>}
                          </td>
                          <td className="px-2 py-2 text-right font-bold text-white">{b.runs}</td>
                          <td className="px-2 py-2 text-right text-slate-300">{b.balls}</td>
                          <td className="px-2 py-2 text-right text-slate-300">{b.fours}</td>
                          <td className="px-2 py-2 text-right text-slate-300">{b.sixes}</td>
                          <td className="px-3 py-2 text-right text-slate-400">{sr}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/60">
                <table className="w-full text-left text-xs">
                  <caption className="sr-only">Bowling scorecard</caption>
                  <thead className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                    <tr>
                      <th className="px-3 py-2">Bowler</th>
                      <th className="px-2 py-2 text-right">O</th>
                      <th className="px-2 py-2 text-right">R</th>
                      <th className="px-2 py-2 text-right">W</th>
                      <th className="px-3 py-2 text-right">Econ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {match.bowlers.map((bw) => {
                      const ov = `${Math.floor(bw.balls / 6)}.${bw.balls % 6}`;
                      const econ = bw.balls > 0 ? ((bw.runsConceded * 6) / bw.balls).toFixed(2) : '0.00';
                      const active = bw.name === match.currentBowler;
                      return (
                        <tr key={bw.name} className={active ? 'bg-cricket-500/10' : ''}>
                          <td className="px-3 py-2 font-medium text-white">
                            {bw.name}
                            {active && <span className="text-cricket-400"> *</span>}
                          </td>
                          <td className="px-2 py-2 text-right text-slate-300">{ov}</td>
                          <td className="px-2 py-2 text-right text-slate-300">{bw.runsConceded}</td>
                          <td className="px-2 py-2 text-right font-bold text-cricket-400">{bw.wickets}</td>
                          <td className="px-3 py-2 text-right text-slate-400">{econ}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {match.inningsSummary && (
        <div className="mt-4 rounded-xl border border-cricket-500/30 bg-cricket-500/10 p-3.5 text-xs text-cricket-100">
          <div className="flex items-center gap-1.5 font-semibold text-cricket-400">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            AI INNINGS SUMMARY
          </div>
          <p className="mt-1">{match.inningsSummary}</p>
          {match.inningsHighlights && match.inningsHighlights.length > 0 && (
            <ul className="mt-2 list-inside list-disc space-y-1 text-[11px] text-cricket-200">
              {match.inningsHighlights.map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
