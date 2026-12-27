'use client';

import { useEffect, useRef, useState } from 'react';
import { ChatItem } from '@/types/match';
import { apiFetch } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { MessageSquare, Send } from 'lucide-react';

interface FanChatProps {
  matchId: string;
  messages: ChatItem[];
}

export function FanChat({ matchId, messages }: FanChatProps) {
  const { user } = useAuth();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    if (!user) {
      setError('Please sign in to chat.');
      return;
    }

    setError('');
    setSending(true);
    try {
      await apiFetch(`/api/matches/${matchId}/chat`, {
        method: 'POST',
        body: JSON.stringify({ text: text.trim() }),
      });
      setText('');
    } catch (err) {
      const apiErr = err as Error & { status?: number };
      if (apiErr.status === 422) {
        setError('Blocked by AI moderation: please keep the chat respectful.');
      } else if (apiErr.status === 429) {
        setError('Slow down! Max 5 messages per 10 seconds.');
      } else {
        setError(apiErr.message || 'Failed to send message');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <section
      aria-label="Live Fan Chat"
      className="flex flex-col rounded-2xl border border-slate-800 bg-navy-900 p-5 shadow-lg"
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-cricket-400" aria-hidden="true" />
          <h2 className="text-base font-bold text-white">Fan Chat</h2>
        </div>
        <span className="text-xs text-slate-400">AI Moderated • 5/10s</span>
      </div>

      <div
        ref={listRef}
        aria-live="polite"
        className="mb-3 h-64 space-y-2.5 overflow-y-auto rounded-xl bg-slate-950/60 p-3"
      >
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-slate-500">
            No messages yet. Start the conversation!
          </div>
        ) : (
          messages.map((m) => (
            <div key={m._id} className="rounded-lg bg-slate-900/80 px-3 py-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-cricket-400">{m.username}</span>
                <span className="text-[10px] text-slate-500">
                  {new Date(m.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <p className="mt-1 text-slate-200">{m.text}</p>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSend} className="flex gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={user ? 'Cheer for your team...' : 'Sign in to chat...'}
          aria-label="Fan chat message"
          disabled={!user || sending}
          maxLength={500}
          className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cricket-500 focus:outline-none disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={!user || sending || !text.trim()}
          aria-label="Send chat message"
          className="flex items-center justify-center rounded-xl bg-cricket-500 px-3.5 py-2 text-navy-950 transition hover:bg-cricket-400 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-2 text-xs text-rose-400">
          {error}
        </p>
      )}
    </section>
  );
}
