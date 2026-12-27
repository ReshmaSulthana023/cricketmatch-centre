'use client';

import Link from 'next/link';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { MatchStatusStrip } from '@/components/MatchStatusStrip';
import { FanChat } from '@/components/chat/FanChat';
import { useAuth } from '@/context/AuthContext';
import { useMatch } from '@/context/MatchContext';
import { MessageSquare } from 'lucide-react';

export default function ChatPage() {
  const { user } = useAuth();
  const { match, chatMessages } = useMatch();

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100">
      <AppHeader />

      <main id="main-content" className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-white">
            <MessageSquare className="h-6 w-6 text-violet-400" aria-hidden="true" />
            Live Fan Chat
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Cheer with fans in real time. Protected by AI moderation and a 5 messages / 10 seconds limit.
          </p>
        </div>

        <MatchStatusStrip />

        {!user && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-navy-900 p-4 text-xs text-slate-300">
            <span>You can read live chat now — sign in to send messages.</span>
            <div className="flex gap-2">
              <Link
                href="/login"
                className="rounded-lg bg-cricket-500 px-3 py-1.5 font-bold text-navy-950 hover:bg-cricket-400"
              >
                Sign In
              </Link>
              <Link
                href="/signup"
                className="rounded-lg border border-slate-700 px-3 py-1.5 font-semibold text-white hover:bg-slate-800"
              >
                Sign Up
              </Link>
            </div>
          </div>
        )}

        <FanChat matchId={match?._id || 'demo'} messages={chatMessages} />
      </main>

      <AppFooter />
    </div>
  );
}
