'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { CRICKET_TEAMS, POPULAR_PLAYERS } from '@/lib/cricketConstants';
import { Activity, ArrowLeft, Eye, EyeOff, Heart, Sparkles, UserPlus } from 'lucide-react';

export default function SignupPage() {
  const { signup } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [favoriteTeam, setFavoriteTeam] = useState('India');
  const [favoritePlayer, setFavoritePlayer] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await signup(name, email, password, {
        favoriteTeam,
        favoritePlayer: favoritePlayer.trim() || undefined,
      });
      router.push('/profile');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-navy-950 lg:grid lg:grid-cols-2">
      {/* Left Branded Panel */}
      <div className="hidden flex-col justify-between border-r border-slate-800 bg-gradient-to-br from-navy-900 via-navy-950 to-emerald-950/50 p-10 lg:flex">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cricket-500 text-navy-950">
            <Activity className="h-5 w-5" />
          </div>
          <span className="text-xl font-extrabold text-white">
            Krikbuzz <span className="text-cricket-400">Live</span>
          </span>
        </Link>

        <div className="max-w-md space-y-6">
          <h2 className="text-3xl font-extrabold leading-tight text-white">
            Build your cricket fan identity.
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            Pick your favorite team and player during signup, unlock live predictions and fan chat, and track your stats in your personal fan profile.
          </p>
          <div className="space-y-3 text-xs text-slate-300">
            <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-navy-900/70 p-3">
              <Heart className="h-4 w-4 text-rose-400" />
              Personal profile with favorite team, player &amp; format
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-navy-900/70 p-3">
              <Sparkles className="h-4 w-4 text-amber-400" />
              Predict next-over runs and earn leaderboard badges
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-navy-900/70 p-3">
              <UserPlus className="h-4 w-4 text-cricket-400" />
              Free forever — takes under 30 seconds
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500">© Krikbuzz Live — AI Cricket Match Centre</p>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <Link
            href="/"
            className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Home
          </Link>

          <div className="rounded-2xl border border-slate-800 bg-navy-900 p-7 shadow-2xl sm:p-8">
            <div className="mb-6 flex items-center gap-2.5 lg:hidden">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cricket-500 text-navy-950">
                <Activity className="h-5 w-5" />
              </div>
              <span className="text-lg font-extrabold text-white">
                Krikbuzz <span className="text-cricket-400">Live</span>
              </span>
            </div>

            <h1 className="text-2xl font-extrabold text-white">Create Fan Account</h1>
            <p className="mt-1 text-xs text-slate-400">
              Set up your account and favorite cricket picks.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="name" className="mb-1.5 block text-xs font-medium text-slate-300">
                  Full Name
                </label>
                <input
                  id="name"
                  type="text"
                  required
                  minLength={2}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cricket-500 focus:outline-none"
                  placeholder="Virat Fan"
                />
              </div>

              <div>
                <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-slate-300">
                  Email Address
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cricket-500 focus:outline-none"
                  placeholder="fan@example.com"
                />
              </div>

              <div>
                <label htmlFor="password" className="mb-1.5 block text-xs font-medium text-slate-300">
                  Password (min 6 characters)
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 pr-10 text-sm text-white placeholder-slate-500 focus:border-cricket-500 focus:outline-none"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="favoriteTeam"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Favorite Team
                  </label>
                  <select
                    id="favoriteTeam"
                    value={favoriteTeam}
                    onChange={(e) => setFavoriteTeam(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2.5 text-xs text-white focus:border-cricket-500 focus:outline-none"
                  >
                    {CRICKET_TEAMS.map((t) => (
                      <option key={t.name} value={t.name}>
                        {t.name} ({t.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="favoritePlayer"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Favorite Player (optional)
                  </label>
                  <input
                    id="favoritePlayer"
                    type="text"
                    list="popular-players-list"
                    value={favoritePlayer}
                    onChange={(e) => setFavoritePlayer(e.target.value)}
                    placeholder="e.g. Virat Kohli"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2.5 text-xs text-white placeholder-slate-500 focus:border-cricket-500 focus:outline-none"
                  />
                  <datalist id="popular-players-list">
                    {POPULAR_PLAYERS.map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </div>
              </div>

              {error && (
                <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-cricket-500 py-2.5 text-sm font-bold text-navy-950 transition hover:bg-cricket-400 disabled:opacity-50"
              >
                {loading ? 'Creating account...' : 'Create Account'}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-slate-400">
              Already have an account?{' '}
              <Link href="/login" className="font-semibold text-cricket-400 hover:underline">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
