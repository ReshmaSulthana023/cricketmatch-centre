import { env } from '../config/env';
import { Match } from '../models/Match';
import { calculateRequiredRunRate, calculateRunRate, formatOvers } from './cricketScoring';

export interface ScoreInnings {
  inning: string;
  runs: number;
  wickets: number;
  overs: number;
}

export interface ScheduleMatchItem {
  id: string;
  team1: string;
  team2: string;
  status: 'live' | 'upcoming' | 'paused' | 'completed';
  source: 'simulator' | 'api' | 'manual';
  isDemo: boolean;
  seriesName: string;
  matchFormat: 'T20' | 'ODI' | 'Test';
  venue: string;
  scheduledStart: string | null;
  statusText: string;
  scores: ScoreInnings[];
  overs?: string;
  runRate?: number;
  requiredRunRate?: number | null;
  battingTeam?: string;
  totalRuns?: number;
  wickets?: number;
}

export interface MatchScheduleResponse {
  live: ScheduleMatchItem[];
  upcoming: ScheduleMatchItem[];
  completed: ScheduleMatchItem[];
  dataSource: 'cricketdata-api' | 'database-fallback';
  apiConfigured: boolean;
  apiError?: string;
  updatedAt: string;
}

interface CricApiScore {
  r?: number;
  w?: number;
  o?: number;
  inning?: string;
}

interface CricApiMatch {
  id: string;
  name?: string;
  matchType?: string;
  status?: string;
  venue?: string;
  dateTimeGMT?: string;
  date?: string;
  teams?: string[];
  score?: CricApiScore[];
  matchStarted?: boolean;
  matchEnded?: boolean;
  series_id?: string;
}

interface CricApiResponse {
  status?: string;
  reason?: string;
  data?: CricApiMatch[];
}

function normalizeFormat(raw?: string): 'T20' | 'ODI' | 'Test' {
  const s = (raw || '').toLowerCase();
  if (s.includes('test')) return 'Test';
  if (s.includes('odi')) return 'ODI';
  return 'T20';
}

function parseTeams(m: CricApiMatch): [string, string] {
  if (Array.isArray(m.teams) && m.teams.length >= 2) {
    return [m.teams[0], m.teams[1]];
  }
  const parts = (m.name || '').split(',')[0].split(/\s+vs\s+/i);
  return [parts[0]?.trim() || 'Team A', parts[1]?.trim() || 'Team B'];
}

function mapCricApiMatch(m: CricApiMatch): ScheduleMatchItem {
  const [team1, team2] = parseTeams(m);
  const status: 'live' | 'upcoming' | 'completed' = m.matchEnded
    ? 'completed'
    : m.matchStarted
    ? 'live'
    : 'upcoming';

  const scores: ScoreInnings[] = (m.score || []).map((s) => ({
    inning: s.inning || '',
    runs: Number(s.r || 0),
    wickets: Number(s.w || 0),
    overs: Number(s.o || 0),
  }));

  const isoDate = m.dateTimeGMT
    ? m.dateTimeGMT.endsWith('Z')
      ? m.dateTimeGMT
      : `${m.dateTimeGMT}Z`
    : m.date
    ? `${m.date}T14:00:00Z`
    : null;

  const seriesName = m.name?.includes(',') ? m.name.split(',').slice(1).join(',').trim() : 'International Series';

  return {
    id: `api_${m.id}`,
    team1,
    team2,
    status,
    source: 'api',
    isDemo: false,
    seriesName: seriesName || 'Live Cricket Series',
    matchFormat: normalizeFormat(m.matchType),
    venue: m.venue || 'Venue TBC',
    scheduledStart: isoDate,
    statusText: m.status || (status === 'upcoming' ? 'Scheduled' : status === 'live' ? 'In progress' : 'Completed'),
    scores,
  };
}

let apiCache: {
  timestamp: number;
  live: ScheduleMatchItem[];
  upcoming: ScheduleMatchItem[];
  completed: ScheduleMatchItem[];
  error?: string;
} | null = null;

const CACHE_TTL_MS = 60_000;

function isApiConfigured(): boolean {
  return Boolean(
    env.cricketApiKey &&
      env.cricketApiKey !== 'your_cricket_api_key_here' &&
      env.cricketApiKey.trim().length > 5
  );
}

async function fetchFromCricketApi(): Promise<{
  live: ScheduleMatchItem[];
  upcoming: ScheduleMatchItem[];
  completed: ScheduleMatchItem[];
  error?: string;
}> {
  if (apiCache && Date.now() - apiCache.timestamp < CACHE_TTL_MS) {
    return apiCache;
  }

  const baseUrl = env.cricketApiUrl.replace(/\/+$/, '');
  const key = encodeURIComponent(env.cricketApiKey.trim());

  try {
    const [currentRes, allRes] = await Promise.all([
      fetch(`${baseUrl}/currentMatches?apikey=${key}&offset=0`, {
        signal: AbortSignal.timeout(8000),
      }),
      fetch(`${baseUrl}/matches?apikey=${key}&offset=0`, {
        signal: AbortSignal.timeout(8000),
      }),
    ]);

    const currentJson = (await currentRes.json()) as CricApiResponse;
    const allJson = (await allRes.json()) as CricApiResponse;

    if (currentJson.status === 'failure' && allJson.status === 'failure') {
      const reason = currentJson.reason || allJson.reason || 'Cricket API returned failure';
      apiCache = { timestamp: Date.now(), live: [], upcoming: [], completed: [], error: reason };
      return apiCache;
    }

    const byId = new Map<string, ScheduleMatchItem>();
    for (const raw of [...(currentJson.data || []), ...(allJson.data || [])]) {
      if (!raw.id) continue;
      const mapped = mapCricApiMatch(raw);
      if (!byId.has(mapped.id) || mapped.scores.length > (byId.get(mapped.id)?.scores.length || 0)) {
        byId.set(mapped.id, mapped);
      }
    }

    const all = Array.from(byId.values());
    const live = all.filter((m) => m.status === 'live');
    const upcoming = all
      .filter((m) => m.status === 'upcoming')
      .sort((a, b) => {
        const ta = a.scheduledStart ? new Date(a.scheduledStart).getTime() : Number.MAX_SAFE_INTEGER;
        const tb = b.scheduledStart ? new Date(b.scheduledStart).getTime() : Number.MAX_SAFE_INTEGER;
        return ta - tb;
      })
      .slice(0, 25);
    const completed = all
      .filter((m) => m.status === 'completed')
      .sort((a, b) => {
        const ta = a.scheduledStart ? new Date(a.scheduledStart).getTime() : 0;
        const tb = b.scheduledStart ? new Date(b.scheduledStart).getTime() : 0;
        return tb - ta;
      })
      .slice(0, 15);

    apiCache = { timestamp: Date.now(), live, upcoming, completed };
    return apiCache;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to reach Cricket API';
    console.warn('[CricketAPI] Fetch error:', message);
    apiCache = {
      timestamp: Date.now(),
      live: [],
      upcoming: [],
      completed: [],
      error: message,
    };
    return apiCache;
  }
}

function hoursFromNow(hours: number): Date {
  return new Date(Date.now() + hours * 3600_000);
}

/**
 * Ensures sample scheduled/upcoming matches exist in MongoDB so the Schedule
 * screen stays useful before CRICKET_API_KEY is configured. Clearly marked as
 * `source: 'manual'` so the UI never pretends sample fixtures are live API data.
 */
export async function ensureScheduledMatches(): Promise<void> {
  const existingCount = await Match.countDocuments({ _id: { $ne: 'demo' } });
  if (existingCount > 0) return;

  const sampleFixtures = [
    {
      _id: 'sched-ind-eng-t20',
      team1: 'India',
      team2: 'England',
      status: 'upcoming' as const,
      source: 'manual' as const,
      seriesName: 'Bilateral T20I Series • 2nd T20I',
      matchFormat: 'T20' as const,
      venue: 'Eden Gardens, Kolkata',
      scheduledStart: hoursFromNow(4),
      statusText: 'Upcoming scheduled fixture',
      battingTeam: 'India',
      bowlingTeam: 'England',
      striker: 'TBC',
      nonStriker: 'TBC',
      currentBowler: 'TBC',
    },
    {
      _id: 'sched-aus-sa-odi',
      team1: 'Australia',
      team2: 'South Africa',
      status: 'upcoming' as const,
      source: 'manual' as const,
      seriesName: 'Champions ODI Cup • Match 3',
      matchFormat: 'ODI' as const,
      venue: 'MCG, Melbourne',
      scheduledStart: hoursFromNow(18),
      statusText: 'Upcoming scheduled fixture',
      battingTeam: 'Australia',
      bowlingTeam: 'South Africa',
      striker: 'TBC',
      nonStriker: 'TBC',
      currentBowler: 'TBC',
    },
    {
      _id: 'sched-nz-pak-t20',
      team1: 'New Zealand',
      team2: 'Pakistan',
      status: 'upcoming' as const,
      source: 'manual' as const,
      seriesName: 'Trans-Tasman T20I Trophy',
      matchFormat: 'T20' as const,
      venue: 'Eden Park, Auckland',
      scheduledStart: hoursFromNow(28),
      statusText: 'Upcoming scheduled fixture',
      battingTeam: 'New Zealand',
      bowlingTeam: 'Pakistan',
      striker: 'TBC',
      nonStriker: 'TBC',
      currentBowler: 'TBC',
    },
    {
      _id: 'sched-ind-aus-test',
      team1: 'India',
      team2: 'Australia',
      status: 'upcoming' as const,
      source: 'manual' as const,
      seriesName: 'Border-Gavaskar Trophy • Day 1',
      matchFormat: 'Test' as const,
      venue: 'Narendra Modi Stadium, Ahmedabad',
      scheduledStart: hoursFromNow(52),
      statusText: 'Upcoming Test match',
      battingTeam: 'India',
      bowlingTeam: 'Australia',
      striker: 'TBC',
      nonStriker: 'TBC',
      currentBowler: 'TBC',
    },
    {
      _id: 'sched-wi-sl-t20',
      team1: 'West Indies',
      team2: 'Sri Lanka',
      status: 'upcoming' as const,
      source: 'manual' as const,
      seriesName: 'Caribbean T20 Clash',
      matchFormat: 'T20' as const,
      venue: 'Kensington Oval, Barbados',
      scheduledStart: hoursFromNow(76),
      statusText: 'Upcoming scheduled fixture',
      battingTeam: 'West Indies',
      bowlingTeam: 'Sri Lanka',
      striker: 'TBC',
      nonStriker: 'TBC',
      currentBowler: 'TBC',
    },
    {
      _id: 'sched-csk-mi-sample',
      team1: 'Chennai Super Kings',
      team2: 'Mumbai Indians',
      status: 'completed' as const,
      source: 'manual' as const,
      seriesName: 'Premier T20 League • Classic Replay',
      matchFormat: 'T20' as const,
      venue: 'MA Chidambaram Stadium, Chennai',
      scheduledStart: hoursFromNow(-12),
      statusText: 'Sample completed fixture (connect CRICKET_API_KEY for real results)',
      battingTeam: 'Chennai Super Kings',
      bowlingTeam: 'Mumbai Indians',
      totalRuns: 184,
      wickets: 5,
      legalBalls: 120,
      striker: 'TBC',
      nonStriker: 'TBC',
      currentBowler: 'TBC',
    },
  ];

  for (const fixture of sampleFixtures) {
    await Match.updateOne({ _id: fixture._id }, { $setOnInsert: fixture }, { upsert: true });
  }
}

function mapDbMatchToScheduleItem(m: {
  _id: string;
  team1: string;
  team2: string;
  status: 'live' | 'upcoming' | 'paused' | 'completed';
  source?: 'simulator' | 'api' | 'manual';
  seriesName?: string;
  matchFormat?: 'T20' | 'ODI' | 'Test';
  venue?: string;
  scheduledStart?: Date;
  statusText?: string;
  totalRuns: number;
  wickets: number;
  legalBalls: number;
  targetScore: number | null;
  battingTeam: string;
  firstInningsScore?: string;
}): ScheduleMatchItem {
  const isDemo = m._id === 'demo';
  const oversStr = formatOvers(m.legalBalls);
  const scores: ScoreInnings[] = [];

  if (m.legalBalls > 0 || m.totalRuns > 0) {
    scores.push({
      inning: `${m.battingTeam} Inning`,
      runs: m.totalRuns,
      wickets: m.wickets,
      overs: Number(oversStr),
    });
  }

  return {
    id: m._id,
    team1: m.team1,
    team2: m.team2,
    status: m.status,
    source: m.source || (isDemo ? 'simulator' : 'manual'),
    isDemo,
    seriesName: m.seriesName || (isDemo ? 'Krikbuzz Live Always-On Demo' : 'Scheduled Cricket Match'),
    matchFormat: m.matchFormat || 'T20',
    venue: m.venue || (isDemo ? 'Wankhede Stadium, Mumbai' : 'Venue TBC'),
    scheduledStart: m.scheduledStart ? new Date(m.scheduledStart).toISOString() : null,
    statusText:
      m.statusText ||
      (isDemo
        ? 'Always-live simulated match (ball every 3s)'
        : m.status === 'upcoming'
        ? 'Scheduled'
        : m.status === 'completed'
        ? 'Completed'
        : 'Live'),
    scores,
    overs: oversStr,
    runRate: calculateRunRate(m.totalRuns, m.legalBalls),
    requiredRunRate: calculateRequiredRunRate(m.targetScore, m.totalRuns, m.legalBalls),
    battingTeam: m.battingTeam,
    totalRuns: m.totalRuns,
    wickets: m.wickets,
  };
}

export async function getMatchSchedule(forceRefresh = false): Promise<MatchScheduleResponse> {
  if (forceRefresh) {
    apiCache = null;
  }

  const dbMatches = await Match.find().lean();
  const dbMapped = dbMatches.map((m) => mapDbMatchToScheduleItem(m));

  const demoMatch = dbMapped.filter((m) => m.isDemo);
  const dbUpcoming = dbMapped
    .filter((m) => !m.isDemo && m.status === 'upcoming')
    .sort((a, b) => {
      const ta = a.scheduledStart ? new Date(a.scheduledStart).getTime() : Number.MAX_SAFE_INTEGER;
      const tb = b.scheduledStart ? new Date(b.scheduledStart).getTime() : Number.MAX_SAFE_INTEGER;
      return ta - tb;
    });
  const dbCompleted = dbMapped.filter((m) => !m.isDemo && m.status === 'completed');
  const dbLiveOthers = dbMapped.filter((m) => !m.isDemo && m.status === 'live');

  if (isApiConfigured()) {
    const apiData = await fetchFromCricketApi();
    const hasRealData =
      apiData.live.length > 0 || apiData.upcoming.length > 0 || apiData.completed.length > 0;

    if (hasRealData) {
      return {
        live: [...apiData.live, ...dbLiveOthers, ...demoMatch],
        upcoming: [...apiData.upcoming, ...dbUpcoming],
        completed: [...apiData.completed, ...dbCompleted],
        dataSource: 'cricketdata-api',
        apiConfigured: true,
        apiError: apiData.error,
        updatedAt: new Date().toISOString(),
      };
    }

    return {
      live: [...dbLiveOthers, ...demoMatch],
      upcoming: dbUpcoming,
      completed: dbCompleted,
      dataSource: 'database-fallback',
      apiConfigured: true,
      apiError: apiData.error || 'Cricket API returned no matches; showing database schedule.',
      updatedAt: new Date().toISOString(),
    };
  }

  return {
    live: [...dbLiveOthers, ...demoMatch],
    upcoming: dbUpcoming,
    completed: dbCompleted,
    dataSource: 'database-fallback',
    apiConfigured: false,
    updatedAt: new Date().toISOString(),
  };
}
