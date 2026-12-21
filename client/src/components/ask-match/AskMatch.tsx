'use client';

import { useState } from 'react';
import { apiFetch } from '@/services/api';
import { Bot, Send } from 'lucide-react';

interface AskMatchProps {
  matchId: string;
}

const SUGGESTIONS = [
  'Top scorer?',
  'Current run rate?',
  'Wickets fallen?',
  'Last over summary?',
];

export function AskMatch({ matchId }: AskMatchProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<Array<{ q: string; a: string }>>([]);
  const [error, setError] = useState('');

  const ask = async (qText: string) => {
    const trimmed = qText.trim();
    if (!trimmed) return;
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ answer: string }>(`/api/matches/${matchId}/ask`, {
        method: 'POST',
        body: JSON.stringify({ question: trimmed }),
      });
      setHistory((prev) => [{ q: trimmed, a: res.answer }, ...prev]);
      setQuestion('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to get answer');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      aria-label="Ask the Match AI Assistant"
      className="rounded-2xl border border-slate-800 bg-navy-900 p-5 shadow-lg"
    >
      <div className="mb-3 flex items-center gap-2">
        <Bot className="h-4 w-4 text-cricket-400" />
        <h2 className="text-base font-bold text-white">ASK THE MATCH</h2>
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => ask(s)}
            disabled={loading}
            className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-cricket-500/50 hover:text-white"
          >
            {s}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask anything about the ongoing match..."
          disabled={loading}
          className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cricket-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          aria-label="Ask question"
          className="flex items-center justify-center rounded-xl bg-cricket-500 px-3.5 py-2 text-navy-950 transition hover:bg-cricket-400 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      {error && <p className="mt-2 text-xs text-rose-400">{error}</p>}

      {history.length > 0 && (
        <div className="mt-3 max-h-48 space-y-2 overflow-y-auto pr-1">
          {history.map((item, idx) => (
            <div key={idx} className="rounded-xl bg-slate-950/70 p-3 text-xs">
              <div className="font-semibold text-slate-300">Q: {item.q}</div>
              <div className="mt-1 text-cricket-300">{item.a}</div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
