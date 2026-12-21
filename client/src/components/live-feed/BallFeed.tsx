'use client';

import { BallItem } from '@/types/match';
import { Sparkles } from 'lucide-react';

interface BallFeedProps {
  balls: BallItem[];
}

export function BallFeed({ balls }: BallFeedProps) {
  return (
    <section
      aria-label="Live Ball-by-Ball Feed"
      className="flex flex-col rounded-2xl border border-slate-800 bg-navy-900 p-5 shadow-lg"
    >
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-bold text-white">Ball-by-Ball Commentary</h2>
        <span className="text-xs text-slate-400">{balls.length} deliveries</span>
      </div>

      <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
        {balls.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
            Waiting for live deliveries...
          </div>
        ) : (
          balls.map((b) => (
            <div
              key={b.seq}
              className="rounded-xl border border-slate-800/80 bg-slate-900/60 p-3.5 transition hover:border-slate-700"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs font-bold text-slate-200">
                    {b.over}.{b.ball}
                  </span>
                  <span className="text-xs font-medium text-slate-400">
                    {b.bowler} to {b.batter}
                  </span>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    b.isWicket
                      ? 'bg-rose-500/20 text-rose-400'
                      : b.totalRuns >= 4
                      ? 'bg-cricket-500/20 text-cricket-400'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {b.isWicket ? 'WICKET' : `${b.totalRuns} run${b.totalRuns !== 1 ? 's' : ''}`}
                </span>
              </div>

              <div className="mt-2 flex items-start gap-2 text-sm text-slate-200">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cricket-400" />
                {b.commentary ? (
                  <p>{b.commentary}</p>
                ) : b.commentaryStatus === 'unavailable' ? (
                  <p className="italic text-slate-500">AI commentary unavailable for this ball.</p>
                ) : (
                  <p className="italic text-slate-500">Generating AI commentary...</p>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
