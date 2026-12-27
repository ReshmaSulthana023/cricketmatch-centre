import Link from 'next/link';
import { Activity } from 'lucide-react';

export function AppFooter() {
  return (
    <footer className="mt-16 border-t border-slate-800/80 bg-navy-950 pb-20 lg:pb-8">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-slate-400 sm:flex-row sm:px-6">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-cricket-500/20 text-cricket-400">
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
          <span className="font-bold text-white">Krikbuzz Live</span>
          <span>• Real-time AI Cricket Match Centre</span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link href="/matches" className="hover:text-cricket-400">Matches</Link>
          <Link href="/live" className="hover:text-cricket-400">Live Match</Link>
          <Link href="/predictions" className="hover:text-cricket-400">Predictions</Link>
          <Link href="/leaderboard" className="hover:text-cricket-400">Leaderboard</Link>
          <Link href="/chat" className="hover:text-cricket-400">Fan Chat</Link>
          <Link href="/ask" className="hover:text-cricket-400">Ask AI</Link>
          <Link href="/profile" className="hover:text-cricket-400">Profile</Link>
        </div>
      </div>
    </footer>
  );
}
