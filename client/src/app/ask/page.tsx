'use client';

import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MatchStatusStrip } from '@/components/MatchStatusStrip';
import { AskMatch } from '@/components/ask-match/AskMatch';
import { useMatch } from '@/context/MatchContext';
import { Bot, ShieldCheck } from 'lucide-react';

export default function AskPage() {
  const { match } = useMatch();

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100">
      <AppHeader />

      <main id="main-content" className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-white">
            <Bot className="h-6 w-6 text-cyan-400" aria-hidden="true" />
            Ask the Match AI
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Type or speak your question — answers are grounded strictly in verified match data.
          </p>
        </div>

        <MatchStatusStrip />

        <AskMatch matchId={match?._id || 'demo'} />

        <div className="flex items-start gap-3 rounded-2xl border border-slate-800 bg-navy-900/70 p-4 text-xs text-slate-300">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cricket-400" aria-hidden="true" />
          <div>
            <div className="font-bold text-white">Anti-Hallucination Guardrail</div>
            <p className="mt-0.5 text-slate-400">
              All numbers (run rate, top scorer, wickets, sixes, last over) are computed directly from the database before calling the AI. Questions about unknown data (like weather or future outcomes) are safely refused.
            </p>
          </div>
        </div>
      </main>

      <AppFooter />
    </div>
  );
}
