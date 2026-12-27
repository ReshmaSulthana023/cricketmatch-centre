'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useMatch } from '@/context/MatchContext';
import { getInitials } from '@/lib/cricketConstants';
import {
  Activity,
  Bell,
  BellOff,
  Bot,
  Calendar,
  Home,
  LogOut,
  Medal,
  MessageSquare,
  Radio,
  Trophy,
  User as UserIcon,
} from 'lucide-react';

const NAV_ITEMS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/matches', label: 'Matches', icon: Calendar },
  { href: '/live', label: 'Live', icon: Radio },
  { href: '/predictions', label: 'Predict', icon: Trophy },
  { href: '/leaderboard', label: 'Ranks', icon: Medal },
  { href: '/chat', label: 'Chat', icon: MessageSquare },
  { href: '/ask', label: 'Ask AI', icon: Bot },
];

export function AppHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { connected, alertsEnabled, toggleWicketAlerts, match } = useMatch();

  const handleLogout = () => {
    logout();
    router.push('/');
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-navy-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand */}
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cricket-500 text-navy-950 shadow-lg shadow-cricket-500/20">
              <Activity className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <div className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                Krikbuzz <span className="text-cricket-400">Live</span>
              </div>
              <div className="hidden items-center gap-1.5 text-[10px] font-medium text-slate-400 sm:flex">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    connected ? 'bg-cricket-400 animate-pulse' : 'bg-amber-400'
                  }`}
                />
                {match ? `${match.battingTeam} ${match.totalRuns}/${match.wickets} (${match.overs})` : 'AI Match Centre'}
              </div>
            </div>
          </Link>

          {/* Desktop Navigation — Separate button for every feature */}
          <nav
            aria-label="Primary features"
            className="hidden items-center gap-1 rounded-2xl border border-slate-800/80 bg-navy-900/80 p-1 lg:flex"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-cricket-500 text-navy-950 shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={toggleWicketAlerts}
              aria-pressed={alertsEnabled}
              aria-label={alertsEnabled ? 'Disable wicket alerts' : 'Enable wicket alerts'}
              title={alertsEnabled ? 'Wicket alerts ON' : 'Enable wicket alerts'}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                alertsEnabled
                  ? 'border-cricket-500/40 bg-cricket-500/15 text-cricket-300'
                  : 'border-slate-800 bg-navy-900 text-slate-400 hover:border-slate-700 hover:text-white'
              }`}
            >
              {alertsEnabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
            </button>

            {user ? (
              <>
                <Link
                  href="/profile"
                  className={`inline-flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                    pathname.startsWith('/profile')
                      ? 'border-cricket-500 bg-cricket-500/15 text-white'
                      : 'border-slate-800 bg-navy-900 text-slate-200 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  <span
                    className="flex h-6 w-6 items-center justify-center rounded-lg text-[10px] font-bold text-white"
                    style={{ backgroundColor: user.avatarColor || '#10B981' }}
                  >
                    {getInitials(user.name)}
                  </span>
                  <span className="hidden max-w-[100px] truncate sm:inline">{user.name}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Log out"
                  title="Log out"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-navy-900 px-2.5 text-xs font-medium text-slate-300 hover:border-rose-500/40 hover:text-rose-300"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden xl:inline">Logout</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-xl border border-slate-800 bg-navy-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-slate-700 hover:text-white"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  className="rounded-xl bg-cricket-500 px-3 py-2 text-xs font-semibold text-navy-950 hover:bg-cricket-400"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile feature navigation"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-800 bg-navy-950/95 px-2 py-1.5 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-6 gap-1">
          {[
            { href: '/', label: 'Home', icon: Home },
            { href: '/live', label: 'Live', icon: Radio },
            { href: '/predictions', label: 'Predict', icon: Trophy },
            { href: '/leaderboard', label: 'Ranks', icon: Medal },
            { href: '/chat', label: 'Chat', icon: MessageSquare },
            { href: user ? '/profile' : '/ask', label: user ? 'Profile' : 'Ask AI', icon: user ? UserIcon : Bot },
          ].map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold transition ${
                  active ? 'bg-cricket-500/15 text-cricket-400' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
