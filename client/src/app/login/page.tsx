'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Radio,
  ShieldCheck,
  Trophy,
} from 'lucide-react';

type AuthMode = 'password' | 'otp';

export default function LoginPage() {
  const { login, requestEmailOtp, verifyEmailOtp } = useAuth();
  const router = useRouter();

  const [mode, setMode] = useState<AuthMode>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Email OTP state
  const [otpStep, setOtpStep] = useState<'request' | 'verify'>('request');
  const [otp, setOtp] = useState('');
  const [otpName, setOtpName] = useState('');
  const [isExistingUser, setIsExistingUser] = useState(true);
  const [otpMessage, setOtpMessage] = useState('');
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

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

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    setOtpMessage('');
    setDevOtp(null);
    setLoading(true);
    try {
      const res = await requestEmailOtp(email);
      setOtpMessage(res.message);
      setIsExistingUser(res.isExistingUser);
      setDevOtp(res.devOtp || null);
      setCooldown(res.cooldownSeconds || 30);
      setOtpStep('verify');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send verification code');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await verifyEmailOtp(email, otp, isExistingUser ? undefined : otpName);
      router.push('/profile');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid verification code');
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError('');
    setOtpMessage('');
    setDevOtp(null);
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
            Sign in with your password or a fast 6-digit Email OTP to submit predictions, climb the live leaderboard, chat with fans, and manage your profile.
          </p>
          <div className="space-y-3 text-xs text-slate-300">
            <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-navy-900/70 p-3">
              <Mail className="h-4 w-4 text-cricket-400" />
              Passwordless 6-digit Email OTP sign-in
            </div>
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
              Choose password sign-in or a one-time email verification code.
            </p>

            {/* Sign-in Mode Switcher */}
            <div
              role="tablist"
              aria-label="Sign-in method"
              className="mt-5 grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'password'}
                onClick={() => switchMode('password')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                  mode === 'password'
                    ? 'bg-cricket-500 text-navy-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                Password
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'otp'}
                onClick={() => switchMode('otp')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                  mode === 'otp'
                    ? 'bg-cricket-500 text-navy-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                Email OTP
              </button>
            </div>

            {mode === 'password' ? (
              <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4">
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
            ) : otpStep === 'request' ? (
              <form onSubmit={handleSendOtp} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="otp-email" className="mb-1.5 block text-xs font-medium text-slate-300">
                    Email Address
                  </label>
                  <input
                    id="otp-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cricket-500 focus:outline-none"
                    placeholder="fan@example.com"
                  />
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    We&apos;ll send a 6-digit one-time code. New emails automatically get a fan account!
                  </p>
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
                  {loading ? 'Sending code...' : 'Send 6-Digit Code'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
                {otpMessage && (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-xl border border-cricket-500/30 bg-cricket-500/10 p-3 text-xs text-cricket-200"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cricket-400" />
                    <span>{otpMessage}</span>
                  </div>
                )}

                {devOtp && (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-center text-xs text-amber-200">
                    <div>Local Dev Preview Code (configure SMTP for real emails):</div>
                    <div className="mt-1 text-2xl font-extrabold tracking-[0.35em] text-amber-300">
                      {devOtp}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">
                    Code sent to <strong className="text-white">{email}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpStep('request');
                      setOtp('');
                      setError('');
                    }}
                    className="font-semibold text-cricket-400 hover:underline"
                  >
                    Change
                  </button>
                </div>

                {!isExistingUser && (
                  <div>
                    <label htmlFor="otp-name" className="mb-1.5 block text-xs font-medium text-slate-300">
                      Your Name (new account)
                    </label>
                    <input
                      id="otp-name"
                      type="text"
                      minLength={2}
                      maxLength={80}
                      value={otpName}
                      onChange={(e) => setOtpName(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cricket-500 focus:outline-none"
                      placeholder="Cricket Fan"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="otp-code" className="mb-1.5 block text-xs font-medium text-slate-300">
                    6-Digit Verification Code
                  </label>
                  <input
                    id="otp-code"
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-3 text-center text-xl font-extrabold tracking-[0.4em] text-white placeholder-slate-600 focus:border-cricket-500 focus:outline-none"
                    placeholder="••••••"
                  />
                </div>

                {error && (
                  <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading || otp.length !== 6}
                  className="w-full rounded-xl bg-cricket-500 py-2.5 text-sm font-bold text-navy-950 transition hover:bg-cricket-400 disabled:opacity-50"
                >
                  {loading ? 'Verifying...' : 'Verify & Sign In'}
                </button>

                <button
                  type="button"
                  disabled={cooldown > 0 || loading}
                  onClick={() => handleSendOtp()}
                  className="w-full rounded-xl border border-slate-800 py-2 text-xs font-semibold text-slate-300 hover:border-slate-700 hover:text-white disabled:opacity-50"
                >
                  {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend Code'}
                </button>
              </form>
            )}

            <p className="mt-6 text-center text-xs text-slate-400">
              New to Krikbuzz Live?{' '}
              <Link href="/signup" className="font-semibold text-cricket-400 hover:underline">
                Create a fan account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
