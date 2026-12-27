'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  Activity,
  ArrowLeft,
  Eye,
  EyeOff,
  Radio,
  ShieldCheck,
  Trophy,
} from 'lucide-react';

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      router.push('/profile');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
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
            Welcome back to the match centre.
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            Sign in with your email and password to submit predictions, climb the live leaderboard, chat with fans, and manage your profile.
          </p>
          <div className="space-y-3 text-xs text-slate-300">
            <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-navy-900/70 p-3">
              <Radio className="h-4 w-4 text-sky-400" />
              Live scores plus today&apos;s &amp; tomorrow&apos;s schedules
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-navy-900/70 p-3">
              <Trophy className="h-4 w-4 text-amber-400" />
              Over predictions &amp; real-time leaderboard points
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-navy-900/70 p-3">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Your favorite team, player &amp; stats saved in profile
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

            <h1 className="text-2xl font-extrabold text-white">Sign In</h1>
            <p className="mt-1 text-xs text-slate-400">
              Sign in with your email and password.
            </p>

            <form onSubmit={handlePasswordSubmit} className="mt-6 space-y-4">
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
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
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
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-slate-400">
              New to Krikbuzz Live?{' '}
              <Link href="/signup" className="font-semibold text-cricket-400 hover:underline">
                Sign Up
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
