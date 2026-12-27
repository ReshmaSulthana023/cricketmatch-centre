'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppHeader } from '@/components/AppHeader';
import { AppFooter } from '@/components/AppFooter';
import { useAuth } from '@/context/AuthContext';
import { useMatch } from '@/context/MatchContext';
import {
  AVATAR_COLORS,
  CRICKET_FORMATS,
  CRICKET_TEAMS,
  getInitials,
  POPULAR_PLAYERS,
} from '@/lib/cricketConstants';
import { CricketFormat } from '@/types/match';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Edit3,
  Heart,
  Mail,
  MapPin,
  Medal,
  MessageSquare,
  Save,
  Shield,
  Sparkles,
  Trophy,
  User as UserIcon,
  X,
} from 'lucide-react';

export default function ProfilePage() {
  const { user, stats, loading, refreshProfile, updateProfile } = useAuth();
  const { myPredictions } = useMatch();

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [favoriteTeam, setFavoriteTeam] = useState('');
  const [favoritePlayer, setFavoritePlayer] = useState('');
  const [favoriteFormat, setFavoriteFormat] = useState<CricketFormat>('T20');
  const [location, setLocation] = useState('');
  const [favoriteMoment, setFavoriteMoment] = useState('');
  const [avatarColor, setAvatarColor] = useState('#10B981');
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);

  useEffect(() => {
    if (user) {
      refreshProfile();
    }
  }, [refreshProfile]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!user) return;
    setName(user.name || '');
    setBio(user.bio || '');
    setFavoriteTeam(user.favoriteTeam || '');
    setFavoritePlayer(user.favoritePlayer || '');
    setFavoriteFormat(user.favoriteFormat || 'T20');
    setLocation(user.location || '');
    setFavoriteMoment(user.favoriteMoment || '');
    setAvatarColor(user.avatarColor || '#10B981');
    setNotificationsEnabled(Boolean(user.notificationsEnabled));
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedMsg('');
    setSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        bio: bio.trim(),
        favoriteTeam,
        favoritePlayer: favoritePlayer.trim(),
        favoriteFormat,
        location: location.trim(),
        favoriteMoment: favoriteMoment.trim(),
        avatarColor,
        notificationsEnabled,
      });
      setEditing(false);
      setSavedMsg('Profile saved successfully!');
      setTimeout(() => setSavedMsg(''), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  const teamMeta = CRICKET_TEAMS.find((t) => t.name === (user?.favoriteTeam || favoriteTeam));

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100">
      <AppHeader />

      <main id="main-content" className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
        {loading ? (
          <div className="h-72 animate-pulse rounded-3xl border border-slate-800 bg-navy-900" />
        ) : !user ? (
          <section className="mx-auto max-w-lg rounded-3xl border border-slate-800 bg-navy-900 p-8 text-center shadow-xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-cricket-500/15 text-cricket-400">
              <UserIcon className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-2xl font-extrabold text-white">Your Cricket Fan Profile</h1>
            <p className="mt-2 text-sm text-slate-400">
              Sign in or create a free account to save your favorite team, favorite player, bio, cricket format, and live prediction stats.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/login"
                className="rounded-xl bg-cricket-500 px-5 py-2.5 text-sm font-bold text-navy-950 hover:bg-cricket-400"
              >
                Sign In
              </Link>
              <Link
                href="/signup"
                className="rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Sign Up
              </Link>
            </div>
          </section>
        ) : (
          <>
            {/* Profile Hero Card */}
            <section className="overflow-hidden rounded-3xl border border-slate-800 bg-navy-900 shadow-xl">
              <div
                className="h-24 w-full sm:h-28"
                style={{
                  background: `linear-gradient(135deg, ${user.avatarColor || '#10B981'}55 0%, #0A1120 75%)`,
                }}
              />
              <div className="px-6 pb-6 sm:px-8">
                <div className="-mt-12 flex flex-wrap items-end justify-between gap-4">
                  <div className="flex items-end gap-4">
                    <div
                      className="flex h-24 w-24 items-center justify-center rounded-2xl border-4 border-navy-900 text-2xl font-extrabold text-white shadow-xl"
                      style={{ backgroundColor: user.avatarColor || '#10B981' }}
                    >
                      {getInitials(user.name)}
                    </div>
                    <div className="pb-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-2xl font-extrabold text-white">{user.name}</h1>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            user.role === 'admin'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-cricket-500/15 text-cricket-400'
                          }`}
                        >
                          {user.role === 'admin' && <Shield className="h-3 w-3" aria-hidden="true" />}
                          {user.role}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                          {user.email}
                        </span>
                        {user.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                            {user.location}
                          </span>
                        )}
                        {user.createdAt && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                            Joined{' '}
                            {new Date(user.createdAt).toLocaleDateString(undefined, {
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEditing((v) => !v);
                      setError('');
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                      editing
                        ? 'border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                        : 'bg-cricket-500 text-navy-950 hover:bg-cricket-400'
                    }`}
                  >
                    {editing ? (
                      <>
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        Cancel Edit
                      </>
                    ) : (
                      <>
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit Profile
                      </>
                    )}
                  </button>
                </div>

                {user.bio && !editing && (
                  <p className="mt-4 max-w-2xl text-sm text-slate-300">{user.bio}</p>
                )}

                {savedMsg && (
                  <div
                    role="status"
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-cricket-500/30 bg-cricket-500/10 px-3 py-2 text-xs font-semibold text-cricket-300"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    {savedMsg}
                  </div>
                )}
              </div>
            </section>

            {/* Onboarding Prompt for Favorite Team & Player after login */}
            {(!user.favoriteTeam || !user.favoritePlayer) && !editing && (
              <section
                aria-label="Complete your cricket preferences"
                className="rounded-3xl border border-cricket-500/40 bg-gradient-to-br from-cricket-500/10 via-navy-900 to-navy-900 p-6 shadow-xl"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="flex items-center gap-2 text-base font-extrabold text-white">
                      <Heart className="h-4 w-4 text-rose-400" aria-hidden="true" />
                      Pick Your Favorite Team &amp; Player
                    </h2>
                    <p className="mt-1 text-xs text-slate-300">
                      Complete your cricket profile — your picks are saved to your MongoDB account.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSave} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
                  <div>
                    <label htmlFor="onboard-team" className="mb-1.5 block text-xs font-medium text-slate-300">
                      Favorite Cricket Team
                    </label>
                    <select
                      id="onboard-team"
                      required
                      value={favoriteTeam}
                      onChange={(e) => setFavoriteTeam(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-cricket-500 focus:outline-none"
                    >
                      <option value="">Select favorite team...</option>
                      {CRICKET_TEAMS.map((t) => (
                        <option key={t.name} value={t.name}>
                          {t.name} ({t.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="onboard-player" className="mb-1.5 block text-xs font-medium text-slate-300">
                      Favorite Cricket Player
                    </label>
                    <input
                      id="onboard-player"
                      type="text"
                      required
                      maxLength={80}
                      list="onboard-players-list"
                      value={favoritePlayer}
                      onChange={(e) => setFavoritePlayer(e.target.value)}
                      placeholder="e.g. Virat Kohli"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cricket-500 focus:outline-none"
                    />
                    <datalist id="onboard-players-list">
                      {POPULAR_PLAYERS.map((p) => (
                        <option key={p} value={p} />
                      ))}
                    </datalist>
                  </div>

                  <button
                    type="submit"
                    disabled={saving || !favoriteTeam || !favoritePlayer.trim()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-cricket-500 px-5 py-2.5 text-sm font-bold text-navy-950 transition hover:bg-cricket-400 disabled:opacity-50"
                  >
                    <Save className="h-4 w-4" aria-hidden="true" />
                    {saving ? 'Saving...' : 'Save Preferences'}
                  </button>
                </form>

                {error && (
                  <p role="alert" className="mt-2 text-xs text-rose-400">
                    {error}
                  </p>
                )}
              </section>
            )}

            {/* Live Fan Stats */}
            <section aria-label="Your fan statistics" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-slate-800 bg-navy-900 p-4">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Trophy className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  Total Points
                </div>
                <div className="mt-1.5 text-2xl font-extrabold text-white">
                  {stats?.totalPoints ?? 0}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-navy-900 p-4">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Medal className="h-3.5 w-3.5 text-cricket-400" aria-hidden="true" />
                  Leaderboard Rank
                </div>
                <div className="mt-1.5 text-2xl font-extrabold text-cricket-400">
                  {stats?.rank ? `#${stats.rank}` : '—'}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-navy-900 p-4">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Sparkles className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                  Predictions
                </div>
                <div className="mt-1.5 text-2xl font-extrabold text-white">
                  {stats?.correctPredictions ?? 0}
                  <span className="text-sm font-medium text-slate-400">
                    /{stats?.totalPredictions ?? 0} exact
                  </span>
                </div>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-navy-900 p-4">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <MessageSquare className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                  Chat Messages
                </div>
                <div className="mt-1.5 text-2xl font-extrabold text-white">
                  {stats?.chatMessagesCount ?? 0}
                </div>
              </div>
            </section>

            {editing ? (
              /* Edit Profile Form */
              <form
                onSubmit={handleSave}
                className="space-y-5 rounded-3xl border border-slate-800 bg-navy-900 p-6 shadow-xl"
              >
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h2 className="text-lg font-extrabold text-white">Edit Fan Profile</h2>
                  <span className="text-xs text-slate-400">Changes save immediately</span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="prof-name" className="mb-1.5 block text-xs font-medium text-slate-300">
                      Full Name
                    </label>
                    <input
                      id="prof-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-cricket-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="prof-location" className="mb-1.5 block text-xs font-medium text-slate-300">
                      City / Location
                    </label>
                    <input
                      id="prof-location"
                      type="text"
                      maxLength={80}
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g. Mumbai, India"
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cricket-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="prof-team" className="mb-1.5 block text-xs font-medium text-slate-300">
                      Favorite Cricket Team
                    </label>
                    <select
                      id="prof-team"
                      value={favoriteTeam}
                      onChange={(e) => setFavoriteTeam(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-cricket-500 focus:outline-none"
                    >
                      <option value="">Select favorite team...</option>
                      {CRICKET_TEAMS.map((t) => (
                        <option key={t.name} value={t.name}>
                          {t.name} ({t.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="prof-player" className="mb-1.5 block text-xs font-medium text-slate-300">
                      Favorite Cricket Player
                    </label>
                    <input
                      id="prof-player"
                      type="text"
                      maxLength={80}
                      list="profile-players-list"
                      value={favoritePlayer}
                      onChange={(e) => setFavoritePlayer(e.target.value)}
                      placeholder="e.g. Virat Kohli"
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cricket-500 focus:outline-none"
                    />
                    <datalist id="profile-players-list">
                      {POPULAR_PLAYERS.map((p) => (
                        <option key={p} value={p} />
                      ))}
                    </datalist>
                  </div>
                </div>

                {/* Quick Pick Player Chips */}
                <div>
                  <div className="mb-2 text-xs font-medium text-slate-400">Quick-pick favorite player</div>
                  <div className="flex flex-wrap gap-1.5">
                    {POPULAR_PLAYERS.slice(0, 10).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setFavoritePlayer(p)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                          favoritePlayer === p
                            ? 'border-cricket-500 bg-cricket-500/20 text-cricket-300'
                            : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Favorite Format */}
                <div>
                  <div className="mb-2 text-xs font-medium text-slate-300">Preferred Cricket Format</div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Preferred cricket format">
                    {CRICKET_FORMATS.map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        aria-pressed={favoriteFormat === fmt}
                        onClick={() => setFavoriteFormat(fmt)}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                          favoriteFormat === fmt
                            ? 'border-cricket-500 bg-cricket-500/20 text-cricket-300'
                            : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="prof-bio" className="mb-1.5 block text-xs font-medium text-slate-300">
                    Fan Bio ({bio.length}/240)
                  </label>
                  <textarea
                    id="prof-bio"
                    rows={2}
                    maxLength={240}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Die-hard cricket fan who never misses a death over..."
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cricket-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="prof-moment" className="mb-1.5 block text-xs font-medium text-slate-300">
                    Favorite Cricket Moment ({favoriteMoment.length}/180)
                  </label>
                  <input
                    id="prof-moment"
                    type="text"
                    maxLength={180}
                    value={favoriteMoment}
                    onChange={(e) => setFavoriteMoment(e.target.value)}
                    placeholder="e.g. Kohli's 82* at MCG in 2022 T20 World Cup"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cricket-500 focus:outline-none"
                  />
                </div>

                {/* Avatar Color & Notifications */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-4">
                  <div>
                    <div className="mb-2 text-xs font-medium text-slate-300">Avatar Accent Color</div>
                    <div className="flex gap-2">
                      {AVATAR_COLORS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          aria-label={`Select color ${color}`}
                          aria-pressed={avatarColor === color}
                          onClick={() => setAvatarColor(color)}
                          className={`h-7 w-7 rounded-full transition ${
                            avatarColor === color ? 'ring-2 ring-white ring-offset-2 ring-offset-navy-900' : ''
                          }`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={notificationsEnabled}
                      onChange={(e) => setNotificationsEnabled(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-700 bg-slate-950 accent-emerald-500"
                    />
                    Prefer wicket alerts enabled
                  </label>
                </div>

                {error && (
                  <p role="alert" className="text-xs text-rose-400">
                    {error}
                  </p>
                )}

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-cricket-500 px-5 py-2 text-xs font-bold text-navy-950 hover:bg-cricket-400 disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            ) : (
              /* Profile Details View */
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <section className="space-y-4 rounded-3xl border border-slate-800 bg-navy-900 p-6 lg:col-span-7">
                  <h2 className="flex items-center gap-2 text-base font-extrabold text-white">
                    <Heart className="h-4 w-4 text-rose-400" aria-hidden="true" />
                    Cricket Favorites
                  </h2>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                      <div className="text-[11px] uppercase tracking-wider text-slate-400">
                        Favorite Team
                      </div>
                      <div className="mt-2 flex items-center gap-2.5">
                        <span
                          className="flex h-9 w-9 items-center justify-center rounded-xl text-[11px] font-extrabold text-white"
                          style={{ backgroundColor: teamMeta?.accent || '#10B981' }}
                        >
                          {teamMeta?.code || (user.favoriteTeam || 'IND').slice(0, 3).toUpperCase()}
                        </span>
                        <span className="text-sm font-bold text-white">
                          {user.favoriteTeam || 'Not selected'}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                      <div className="text-[11px] uppercase tracking-wider text-slate-400">
                        Favorite Player
                      </div>
                      <div className="mt-2 text-sm font-bold text-white">
                        {user.favoritePlayer || (
                          <button
                            type="button"
                            onClick={() => setEditing(true)}
                            className="text-xs font-semibold text-cricket-400 hover:underline"
                          >
                            + Add favorite player
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                      <div className="text-[11px] uppercase tracking-wider text-slate-400">
                        Preferred Format
                      </div>
                      <div className="mt-2 inline-flex rounded-full bg-cricket-500/15 px-3 py-1 text-xs font-bold text-cricket-300">
                        {user.favoriteFormat || 'T20'}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                      <div className="text-[11px] uppercase tracking-wider text-slate-400">
                        Wicket Alerts
                      </div>
                      <div className="mt-2 text-sm font-bold text-white">
                        {user.notificationsEnabled ? 'Enabled' : 'Disabled'}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                    <div className="text-[11px] uppercase tracking-wider text-slate-400">
                      Favorite Cricket Moment
                    </div>
                    <p className="mt-1.5 text-sm text-slate-200">
                      {user.favoriteMoment || 'No favorite moment added yet — click Edit Profile to share yours!'}
                    </p>
                  </div>
                </section>

                <section className="flex flex-col justify-between rounded-3xl border border-slate-800 bg-navy-900 p-6 lg:col-span-5">
                  <div>
                    <h2 className="flex items-center gap-2 text-base font-extrabold text-white">
                      <Trophy className="h-4 w-4 text-amber-400" aria-hidden="true" />
                      Recent Predictions
                    </h2>

                    {myPredictions.length === 0 ? (
                      <div className="mt-4 rounded-2xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
                        You haven&apos;t made any over predictions yet.
                      </div>
                    ) : (
                      <div className="mt-4 space-y-2">
                        {myPredictions.slice(0, 6).map((p) => (
                          <div
                            key={p._id}
                            className="flex items-center justify-between rounded-xl bg-slate-950/70 px-3 py-2.5 text-xs"
                          >
                            <span className="text-slate-300">
                              Inn {p.innings} • Over {p.over + 1} ({p.bucket})
                            </span>
                            <span
                              className={`font-bold ${
                                p.status === 'scored' ? 'text-cricket-400' : 'text-amber-400'
                              }`}
                            >
                              {p.status === 'scored' ? `+${p.points} pts` : 'Pending'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2">
                    <Link
                      href="/predictions"
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-cricket-500 px-3 py-2 text-xs font-bold text-navy-950 hover:bg-cricket-400"
                    >
                      Predict Now
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <Link
                      href="/leaderboard"
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      Leaderboard
                    </Link>
                  </div>
                </section>
              </div>
            )}
          </>
        )}
      </main>

      <AppFooter />
    </div>
  );
}
