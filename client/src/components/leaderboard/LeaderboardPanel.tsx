'use client';

import { LeaderboardEntry } from '@/types/match';
import { useAuth } from '@/context/AuthContext';
import { Medal } from 'lucide-react';

interface LeaderboardPanelProps {
  entries: LeaderboardEntry[];
}

export function LeaderboardPanel({ entries }: LeaderboardPanelProps) {
  const { user } = useAuth();

  return (
    <section
      aria-label="Live Leaderboard"
      className="rounded-2xl border border-slate-800 bg-navy-900 p-5 shadow-lg"
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Medal className="h-4 w-4 text-cricket-400" />
          <h2 className="text-base font-bold text-white">Live Leaderboard</h2>
        </div>
        <span className="text-xs text-slate-400">Top Fans</span>
      </div>

      {entries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
          No predictions scored yet. Submit a prediction to climb the ranks!
        </div>
      ) : (
        <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
          {entries.map((entry) => {
            const isMe = user?.id === entry.userId;
            return (
              <div
                key={entry.userId}
                className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs ${
                  isMe
                    ? 'border border-cricket-500/40 bg-cricket-500/15 text-white'
                    : 'bg-slate-900/70 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-800 font-bold text-slate-200">
                    {entry.rank}
                  </span>
                  <div>
                    <div className="font-semibold">
                      {entry.username} {isMe && <span className="text-cricket-400">(You)</span>}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {entry.correctPredictions}/{entry.totalPredictions} exact
                    </div>
                  </div>
                </div>
                <span className="font-bold text-cricket-400">{entry.totalPoints} pts</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
