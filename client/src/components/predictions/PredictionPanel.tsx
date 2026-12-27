'use client';

import { useState } from 'react';
import { apiFetch } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { MatchData, PredictionItem } from '@/types/match';
import { Trophy, Lock, CheckCircle2 } from 'lucide-react';

interface PredictionPanelProps {
  match: MatchData;
  myPredictions: PredictionItem[];
  onSubmitted: () => void;
}

const BUCKETS: Array<{ value: '0-5' | '6-10' | '11+'; label: string }> = [
  { value: '0-5', label: '0–5 Runs' },
  { value: '6-10', label: '6–10 Runs' },
  { value: '11+', label: '11+ Runs' },
];

export function PredictionPanel({ match, myPredictions, onSubmitted }: PredictionPanelProps) {
  const { user } = useAuth();
  const [selected, setSelected] = useState<'0-5' | '6-10' | '11+'>('6-10');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const isFinalOver = match.currentOver >= 19;
  const targetOver = match.currentOver + 1;
  const alreadyPredicted = myPredictions.find(
    (p) =>
      p.innings === match.currentInnings &&
      p.over === targetOver &&
      (p.cycle === undefined || match.cycle === undefined || p.cycle === match.cycle)
  );

  const handleSubmit = async () => {
    if (!user) {
      setError('Please sign in to submit predictions.');
      return;
    }
    if (isFinalOver) return;
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await apiFetch(`/api/matches/${match._id}/predictions`, {
        method: 'POST',
        body: JSON.stringify({
          innings: match.currentInnings,
          over: targetOver,
          bucket: selected,
        }),
      });
      setSuccess(`Prediction locked for Over ${targetOver + 1}!`);
      onSubmitted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit prediction');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label="Over Predictions"
      className="rounded-2xl border border-slate-800 bg-navy-900 p-5 shadow-lg"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-amber-400" aria-hidden="true" />
          <h2 className="text-base font-bold text-white">PREDICT THE NEXT OVER!</h2>
        </div>
        <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">
          {isFinalOver ? 'Final Over' : `Over ${targetOver + 1}`}
        </span>
      </div>

      <p className="mt-1 text-xs text-slate-400">
        How many runs will be scored? Exact: 10 pts • Adjacent: 3 pts
      </p>

      {isFinalOver ? (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 p-3 text-xs text-slate-300">
          <Lock className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
          <span>Predictions are closed for the final over. Next innings opens shortly!</span>
        </div>
      ) : alreadyPredicted ? (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-cricket-500/30 bg-cricket-500/10 p-3 text-sm text-cricket-300">
          <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Locked: <strong>{alreadyPredicted.bucket}</strong> for Over {targetOver + 1}
          </span>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Select run bucket">
            {BUCKETS.map((b) => (
              <button
                key={b.value}
                type="button"
                aria-pressed={selected === b.value}
                onClick={() => setSelected(b.value)}
                className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                  selected === b.value
                    ? 'border-cricket-500 bg-cricket-500/20 text-cricket-300'
                    : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="w-full rounded-xl bg-cricket-500 px-4 py-2.5 text-sm font-semibold text-navy-950 transition hover:bg-cricket-400 disabled:opacity-50"
          >
            {submitting ? 'Submitting...' : 'Submit Prediction'}
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-2 text-xs text-rose-400">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="mt-2 flex items-center gap-1 text-xs text-cricket-400">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> {success}
        </p>
      )}

      {myPredictions.length > 0 && (
        <div className="mt-4 border-t border-slate-800 pt-3">
          <div className="mb-2 text-xs font-semibold text-slate-400">Your Recent Predictions</div>
          <div className="max-h-28 space-y-1.5 overflow-y-auto">
            {myPredictions.slice(0, 5).map((p) => (
              <div
                key={p._id}
                className="flex items-center justify-between rounded-lg bg-slate-900/70 px-2.5 py-1.5 text-xs"
              >
                <span className="text-slate-300">
                  Inn {p.innings} • Ov {p.over + 1} ({p.bucket})
                </span>
                <span
                  className={`font-semibold ${
                    p.status === 'scored' ? 'text-cricket-400' : 'text-amber-400'
                  }`}
                >
                  {p.status === 'scored' ? `+${p.points} pts` : 'Pending'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
