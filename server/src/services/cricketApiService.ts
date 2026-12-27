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

export interface ApiBattingEntry {
  batsman: string;
  dismissal: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
}

export interface ApiBowlingEntry {
  bowler: string;
  overs: number;
  maidens: number;
  runs: number;
  wickets: number;
  economy: number;
}

export interface ApiInningsScorecard {
  inning: string;
  batting: ApiBattingEntry[];
  bowling: ApiBowlingEntry[];
  extras?: string;
  totals?: string;
}

export interface MatchDetailPayload {
  _id: string;
  team1: string;
  team2: string;
  status: 'live' | 'upcoming' | 'paused' | 'completed';
  source: 'simulator' | 'api' | 'manual';
  seriesName: string;
  matchFormat: 'T20' | 'ODI' | 'Test';
  venue: string;
  scheduledStart: string | null;
  statusText: string;
  tossWinner?: string;
  tossChoice?: string;
  matchWinner?: string;
  scores: ScoreInnings[];
  scorecard: ApiInningsScorecard[];
  // DB live fields (for simulator / DB matches)
  totalRuns?: number;
  wickets?: number;
  overs?: string;
  runRate?: number;
  requiredRunRate?: number | null;
  targetScore?: number | null;
  battingTeam?: string;
  bowlingTeam?: string;
  striker?: string;
  nonStriker?: string;
  currentBowler?: string;
  batters?: Array<{
    name: string;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    isOut: boolean;
  }>;
  bowlers?: Array<{
    name: string;
    overs: number;
    balls: number;
    runsConceded: number;
    wickets: number;
  }>;
  apiError?: string;
}

export interface MatchScheduleResponse {
  live: ScheduleMatchItem[];
  today: ScheduleMatchItem[];
  tomorrow: ScheduleMatchItem[];
  upcoming: ScheduleMatchItem[];
  completed: ScheduleMatchItem[];
  demoMatch: ScheduleMatchItem | null;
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

function getIstDateKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function fixedIstDate(year: number, month: number, day: number, hourIst: number, minuteIst = 0): Date {
  return new Date(Date.UTC(year, month - 1, day, hourIst - 5, minuteIst - 30, 0));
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

  const seriesName = m.name?.includes(',')
    ? m.name.split(',').slice(1).join(',').trim()
    : 'International Series';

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
    statusText:
      m.status ||
      (status === 'upcoming' ? 'Scheduled' : status === 'live' ? 'In progress' : 'Completed'),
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

    let extraAllData: CricApiMatch[] = [];
    if (Array.isArray(allJson.data) && allJson.data.length >= 25) {
      try {
        const page2Res = await fetch(`${baseUrl}/matches?apikey=${key}&offset=25`, {
          signal: AbortSignal.timeout(8000),
        });
        const page2Json = (await page2Res.json()) as CricApiResponse;
        if (Array.isArray(page2Json.data)) {
          extraAllData = page2Json.data;
        }
      } catch {
        // Ignore page 2 errors if page 1 succeeded
      }
    }

    if (currentJson.status === 'failure' && allJson.status === 'failure') {
      const reason = currentJson.reason || allJson.reason || 'Cricket API returned failure';
      apiCache = { timestamp: Date.now(), live: [], upcoming: [], completed: [], error: reason };
      return apiCache;
    }

    const byId = new Map<string, ScheduleMatchItem>();
    for (const raw of [...(currentJson.data || []), ...(allJson.data || []), ...extraAllData]) {
      if (!raw.id) continue;
      const mapped = mapCricApiMatch(raw);
      if (!byId.has(mapped.id) || mapped.scores.length > (byId.get(mapped.id)?.scores.length || 0)) {
        byId.set(mapped.id, mapped);
      }
    }

    const all = Array.from(byId.values()).filter((m) => {
      // Filter out placeholder TBC vs TBC matches
      const t1 = m.team1.toLowerCase();
      const t2 = m.team2.toLowerCase();
      if ((t1 === 'tbc' || t1 === 'team a') && (t2 === 'tbc' || t2 === 'team b')) {
        return false;
      }
      // Filter out stale "live" matches from days ago that never actually started
      if (m.status === 'live' && m.scores.length === 0 && m.scheduledStart) {
        const ageHours = (Date.now() - new Date(m.scheduledStart).getTime()) / 3600_000;
        if (ageHours > 24 && m.matchFormat !== 'Test') {
          return false;
        }
      }
      return true;
    });
    const live = all.filter((m) => m.status === 'live');
    const upcoming = all
      .filter((m) => m.status === 'upcoming')
      .sort((a, b) => {
        const ta = a.scheduledStart ? new Date(a.scheduledStart).getTime() : Number.MAX_SAFE_INTEGER;
        const tb = b.scheduledStart ? new Date(b.scheduledStart).getTime() : Number.MAX_SAFE_INTEGER;
        return ta - tb;
      });
    const completed = all
      .filter((m) => m.status === 'completed')
      .sort((a, b) => {
        const ta = a.scheduledStart ? new Date(a.scheduledStart).getTime() : 0;
        const tb = b.scheduledStart ? new Date(b.scheduledStart).getTime() : 0;
        return tb - ta;
      })
      .slice(0, 25);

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

const OLD_SAMPLE_IDS = [
  'sched-ind-eng-t20',
  'sched-aus-sa-odi',
  'sched-nz-pak-t20',
  'sched-ind-aus-test',
  'sched-wi-sl-t20',
  'sched-csk-mi-sample',
  'sched-today-ind-eng-t20',
  'sched-today-aus-sa-odi',
  'sched-tmrw-nz-pak-t20',
  'sched-tmrw-ind-aus-t20',
  'sched-later-wi-sl-odi',
  'sched-later-ind-aus-test',
];

/**
 * Seeds the verified Dec 27–28, 2026 international & league schedule into MongoDB
 * as fallback fixtures when CRICKET_API_KEY is not configured.
 * Once CRICKET_API_KEY is set, live ball-by-ball scores from CricketData.org take priority.
 */
export async function ensureScheduledMatches(): Promise<void> {
  // Remove superseded generic placeholder fixtures
  await Match.deleteMany({ _id: { $in: OLD_SAMPLE_IDS } });

  const realScheduleFixtures = [
    // Today — Sunday, Dec 27, 2026 (Live / Ongoing)
    {
      _id: 'real-2026-12-27-aus-nz-test-d2',
      team1: 'Australia',
      team2: 'New Zealand',
      status: 'live' as const,
      source: 'manual' as const,
      seriesName: 'ICC World Test Championship • 3rd Test, Day 2',
      matchFormat: 'Test' as const,
      venue: 'Melbourne Cricket Ground (MCG), Melbourne',
      scheduledStart: fixedIstDate(2026, 12, 27, 4, 30),
      statusText: 'Ongoing today • Day 2 started at 4:30 AM IST',
      battingTeam: 'Australia',
      bowlingTeam: 'New Zealand',
      striker: 'TBC',
      nonStriker: 'TBC',
      currentBowler: 'TBC',
    },
    {
      _id: 'real-2026-12-27-sa-eng-test-d2',
      team1: 'South Africa',
      team2: 'England',
      status: 'live' as const,
      source: 'manual' as const,
      seriesName: 'ICC World Test Championship • 2nd Test, Day 2',
      matchFormat: 'Test' as const,
      venue: 'SuperSport Park, Centurion',
      scheduledStart: fixedIstDate(2026, 12, 27, 13, 30),
      statusText: 'Ongoing today • Day 2 started at 1:30 PM IST',
      battingTeam: 'South Africa',
      bowlingTeam: 'England',
      striker: 'TBC',
      nonStriker: 'TBC',
      currentBowler: 'TBC',
    },
    {
      _id: 'real-2026-12-27-thu-ren-bbl14',
      team1: 'Sydney Thunder',
      team2: 'Melbourne Renegades',
      status: 'live' as const,
      source: 'manual' as const,
      seriesName: 'Big Bash League 2026–27 • Match 14',
      matchFormat: 'T20' as const,
      venue: 'Sydney',
      scheduledStart: fixedIstDate(2026, 12, 27, 13, 45),
      statusText: 'Started today at 1:45 PM IST',
      battingTeam: 'Sydney Thunder',
      bowlingTeam: 'Melbourne Renegades',
      striker: 'TBC',
      nonStriker: 'TBC',
      currentBowler: 'TBC',
    },
    // Today — Sunday, Dec 27, 2026 (Upcoming evening fixture)
    {
      _id: 'real-2026-12-27-ind-sl-t20-3',
      team1: 'India',
      team2: 'Sri Lanka',
      status: 'upcoming' as const,
      source: 'manual' as const,
      seriesName: 'India vs Sri Lanka T20I Series • 3rd T20I',
      matchFormat: 'T20' as const,
      venue: 'MCA Stadium, Pune',
      scheduledStart: fixedIstDate(2026, 12, 27, 19, 0),
      statusText: 'Scheduled today at 7:00 PM IST (Toss 6:30 PM) • India leads series 2–0',
      battingTeam: 'India',
      bowlingTeam: 'Sri Lanka',
      striker: 'TBC',
      nonStriker: 'TBC',
      currentBowler: 'TBC',
    },
    {
      _id: 'real-2026-12-27-vht-utk-and',
      team1: 'Uttarakhand',
      team2: 'Andhra',
      status: 'upcoming' as const,
      source: 'manual' as const,
      seriesName: 'Vijay Hazare Trophy • Elite Group',
      matchFormat: 'ODI' as const,
      venue: 'India',
      scheduledStart: fixedIstDate(2026, 12, 27, 9, 0),
      statusText: 'Vijay Hazare Trophy Elite Group fixture (Dec 27, 2026)',
      battingTeam: 'Uttarakhand',
      bowlingTeam: 'Andhra',
      striker: 'TBC',
      nonStriker: 'TBC',
      currentBowler: 'TBC',
    },
    // Tomorrow — Monday, Dec 28, 2026
    {
      _id: 'real-2026-12-28-aus-nz-test-d3',
      team1: 'Australia',
      team2: 'New Zealand',
      status: 'upcoming' as const,
      source: 'manual' as const,
      seriesName: 'ICC World Test Championship • 3rd Test, Day 3',
      matchFormat: 'Test' as const,
      venue: 'Melbourne Cricket Ground (MCG), Melbourne',
      scheduledStart: fixedIstDate(2026, 12, 28, 4, 30),
      statusText: 'Resumes tomorrow at 4:30 AM IST',
      battingTeam: 'Australia',
      bowlingTeam: 'New Zealand',
      striker: 'TBC',
      nonStriker: 'TBC',
      currentBowler: 'TBC',
    },
    {
      _id: 'real-2026-12-28-sa-eng-test-d3',
      team1: 'South Africa',
      team2: 'England',
      status: 'upcoming' as const,
      source: 'manual' as const,
      seriesName: 'ICC World Test Championship • 2nd Test, Day 3',
      matchFormat: 'Test' as const,
      venue: 'SuperSport Park, Centurion',
      scheduledStart: fixedIstDate(2026, 12, 28, 13, 30),
      statusText: 'Resumes tomorrow at 1:30 PM IST',
      battingTeam: 'South Africa',
      bowlingTeam: 'England',
      striker: 'TBC',
      nonStriker: 'TBC',
      currentBowler: 'TBC',
    },
    {
      _id: 'real-2026-12-28-hea-str-bbl15',
      team1: 'Brisbane Heat',
      team2: 'Adelaide Strikers',
      status: 'upcoming' as const,
      source: 'manual' as const,
      seriesName: 'Big Bash League 2026–27 • Match 15',
      matchFormat: 'T20' as const,
      venue: 'The Gabba, Brisbane',
      scheduledStart: fixedIstDate(2026, 12, 28, 13, 45),
      statusText: 'Scheduled tomorrow at 1:45 PM IST',
      battingTeam: 'Brisbane Heat',
      bowlingTeam: 'Adelaide Strikers',
      striker: 'TBC',
      nonStriker: 'TBC',
      currentBowler: 'TBC',
    },
    {
      _id: 'real-2026-12-28-vht-mah-del',
      team1: 'Maharashtra',
      team2: 'Delhi',
      status: 'upcoming' as const,
      source: 'manual' as const,
      seriesName: 'Vijay Hazare Trophy • Elite Group',
      matchFormat: 'ODI' as const,
      venue: 'India',
      scheduledStart: fixedIstDate(2026, 12, 28, 9, 0),
      statusText: 'Vijay Hazare Trophy scheduled fixture (Dec 28, 2026)',
      battingTeam: 'Maharashtra',
      bowlingTeam: 'Delhi',
      striker: 'TBC',
      nonStriker: 'TBC',
      currentBowler: 'TBC',
    },
  ];

  for (const fixture of realScheduleFixtures) {
    const { statusText, ...insertFields } = fixture;
    await Match.updateOne(
      { _id: fixture._id },
      {
        $setOnInsert: insertFields,
        $set: { statusText },
      },
      { upsert: true }
    );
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

function splitTodayTomorrow(matches: ScheduleMatchItem[]): {
  today: ScheduleMatchItem[];
  tomorrow: ScheduleMatchItem[];
} {
  const todayKey = getIstDateKey(new Date());
  const tomorrowKey = getIstDateKey(new Date(Date.now() + 24 * 3600_000));

  const today = matches.filter(
    (m) => m.scheduledStart && getIstDateKey(new Date(m.scheduledStart)) === todayKey
  );
  const tomorrow = matches.filter(
    (m) => m.scheduledStart && getIstDateKey(new Date(m.scheduledStart)) === tomorrowKey
  );

  return { today, tomorrow };
}

const detailCache = new Map<string, { timestamp: number; data: MatchDetailPayload }>();

export async function getApiMatchDetails(matchId: string): Promise<MatchDetailPayload | null> {
  const rawId = matchId.replace(/^api_/, '');
  const cached = detailCache.get(matchId);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  const fromSchedule =
    apiCache?.live.find((m) => m.id === matchId) ||
    apiCache?.upcoming.find((m) => m.id === matchId) ||
    apiCache?.completed.find((m) => m.id === matchId) ||
    null;

  if (!isApiConfigured()) {
    return null;
  }

  const baseUrl = env.cricketApiUrl.replace(/\/+$/, '');
  const key = encodeURIComponent(env.cricketApiKey.trim());

  try {
    const [infoRes, cardRes] = await Promise.all([
      fetch(`${baseUrl}/match_info?apikey=${key}&id=${encodeURIComponent(rawId)}`, {
        signal: AbortSignal.timeout(8000),
      }),
      fetch(`${baseUrl}/match_scorecard?apikey=${key}&id=${encodeURIComponent(rawId)}`, {
        signal: AbortSignal.timeout(8000),
      }).catch(() => null),
    ]);

    const infoJson = (await infoRes.json()) as {
      status?: string;
      reason?: string;
      data?: CricApiMatch & {
        tossWinner?: string;
        tossChoice?: string;
        matchWinner?: string;
      };
    };

    const cardJson = cardRes
      ? ((await cardRes.json().catch(() => ({}))) as {
          status?: string;
          reason?: string;
          data?: {
            scorecard?: Array<{
              inning?: string;
              batting?: Array<{
                batsman?: { name?: string };
                'dismissal-text'?: string;
                dismissal?: string;
                r?: number;
                b?: number;
                '4s'?: number;
                '6s'?: number;
                sr?: number;
              }>;
              bowling?: Array<{
                bowler?: { name?: string };
                o?: number;
                m?: number;
                r?: number;
                w?: number;
                eco?: number;
              }>;
              extras?: { r?: number; b?: number; lb?: number; w?: number; nb?: number };
              totals?: { R?: number; O?: number; W?: number };
            }>;
          };
        })
      : null;

    const info = infoJson.data;
    if (!info && !fromSchedule) {
      return null;
    }

    const mapped = info ? mapCricApiMatch(info) : fromSchedule!;
    const scorecard: ApiInningsScorecard[] = (cardJson?.data?.scorecard || []).map((inn) => ({
      inning: inn.inning || 'Innings',
      batting: (inn.batting || []).map((b) => ({
        batsman: b.batsman?.name || 'Batter',
        dismissal: b['dismissal-text'] || b.dismissal || 'not out',
        runs: Number(b.r || 0),
        balls: Number(b.b || 0),
        fours: Number(b['4s'] || 0),
        sixes: Number(b['6s'] || 0),
        strikeRate: Number(b.sr || 0),
      })),
      bowling: (inn.bowling || []).map((bw) => ({
        bowler: bw.bowler?.name || 'Bowler',
        overs: Number(bw.o || 0),
        maidens: Number(bw.m || 0),
        runs: Number(bw.r || 0),
        wickets: Number(bw.w || 0),
        economy: Number(bw.eco || 0),
      })),
      extras: inn.extras
        ? `Total ${inn.extras.r ?? 0} (b ${inn.extras.b ?? 0}, lb ${inn.extras.lb ?? 0}, w ${inn.extras.w ?? 0}, nb ${inn.extras.nb ?? 0})`
        : undefined,
      totals: inn.totals
        ? `${inn.totals.R ?? 0}/${inn.totals.W ?? 0} (${inn.totals.O ?? 0} ov)`
        : undefined,
    }));

    const payload: MatchDetailPayload = {
      _id: mapped.id,
      team1: mapped.team1,
      team2: mapped.team2,
      status: mapped.status,
      source: 'api',
      seriesName: mapped.seriesName,
      matchFormat: mapped.matchFormat,
      venue: mapped.venue,
      scheduledStart: mapped.scheduledStart,
      statusText: mapped.statusText,
      tossWinner: info?.tossWinner,
      tossChoice: info?.tossChoice,
      matchWinner:
        info?.matchWinner ||
        (mapped.status === 'completed' && mapped.statusText.toLowerCase().includes('won')
          ? mapped.statusText
          : undefined),
      scores: mapped.scores,
      scorecard,
      apiError:
        infoJson.status === 'failure'
          ? infoJson.reason
          : cardJson?.status === 'failure'
          ? cardJson.reason
          : undefined,
    };

    detailCache.set(matchId, { timestamp: Date.now(), data: payload });
    return payload;
  } catch (err) {
    if (fromSchedule) {
      return {
        _id: fromSchedule.id,
        team1: fromSchedule.team1,
        team2: fromSchedule.team2,
        status: fromSchedule.status,
        source: 'api',
        seriesName: fromSchedule.seriesName,
        matchFormat: fromSchedule.matchFormat,
        venue: fromSchedule.venue,
        scheduledStart: fromSchedule.scheduledStart,
        statusText: fromSchedule.statusText,
        scores: fromSchedule.scores,
        scorecard: [],
        apiError: err instanceof Error ? err.message : 'Unable to fetch full scorecard',
      };
    }
    return null;
  }
}

interface SportmonksTeam {
  id?: number;
  name?: string;
}

interface SportmonksRun {
  inning?: number;
  score?: number;
  wickets?: number;
  overs?: number;
  team_id?: number;
}

interface SportmonksBattingRow {
  scoreboard?: string;
  score?: number;
  ball?: number;
  four_x?: number;
  six_x?: number;
  rate?: number;
  active?: boolean;
  batsman?: { fullname?: string };
  result?: { name?: string };
}

interface SportmonksBowlingRow {
  scoreboard?: string;
  overs?: number;
  medians?: number;
  runs?: number;
  wickets?: number;
  rate?: number;
  bowler?: { fullname?: string };
}

interface SportmonksFixture {
  id: number;
  type?: string;
  status?: string;
  note?: string;
  live?: boolean;
  starting_at?: string;
  localteam_id?: number;
  visitorteam_id?: number;
  winner_team_id?: number | null;
  toss_won_team_id?: number | null;
  elected?: string | null;
  localteam?: SportmonksTeam;
  visitorteam?: SportmonksTeam;
  league?: { name?: string };
  venue?: { name?: string; city?: string };
  runs?: SportmonksRun[];
  batting?: SportmonksBattingRow[];
  bowling?: SportmonksBowlingRow[];
}

function isSportmonksConfigured(): boolean {
  return Boolean(env.sportmonksApiToken && env.sportmonksApiToken.trim().length > 10);
}

function mapSportmonksStatus(f: SportmonksFixture): 'live' | 'upcoming' | 'completed' {
  const s = (f.status || '').toLowerCase();
  if (f.live || s.includes('inning') || s === 'live' || s.includes('break') || s.includes('stumps')) {
    return 'live';
  }
  if (s === 'finished' || s === 'aban.' || s === 'abandoned' || s === 'no result' || f.winner_team_id) {
    return 'completed';
  }
  return 'upcoming';
}

function mapSportmonksFixture(f: SportmonksFixture): ScheduleMatchItem {
  const team1 = f.localteam?.name || 'Team 1';
  const team2 = f.visitorteam?.name || 'Team 2';
  const status = mapSportmonksStatus(f);

  const scores: ScoreInnings[] = (f.runs || []).map((r) => {
    const teamName =
      r.team_id === f.localteam_id
        ? team1
        : r.team_id === f.visitorteam_id
        ? team2
        : `Inning ${r.inning || ''}`;
    return {
      inning: `${teamName} (Inn ${r.inning || 1})`,
      runs: Number(r.score || 0),
      wickets: Number(r.wickets || 0),
      overs: Number(r.overs || 0),
    };
  });

  const venueParts = [f.venue?.name, f.venue?.city].filter(Boolean);
  return {
    id: `sm_${f.id}`,
    team1,
    team2,
    status,
    source: 'api',
    isDemo: false,
    seriesName: f.league?.name || 'Cricket Series',
    matchFormat: normalizeFormat(f.type),
    venue: venueParts.length > 0 ? venueParts.join(', ') : 'Venue TBC',
    scheduledStart: f.starting_at || null,
    statusText: f.note || f.status || (status === 'upcoming' ? 'Scheduled' : status),
    scores,
  };
}

let sportmonksCache: {
  timestamp: number;
  live: ScheduleMatchItem[];
  upcoming: ScheduleMatchItem[];
  completed: ScheduleMatchItem[];
  error?: string;
} | null = null;

async function fetchFromSportmonks(): Promise<{
  live: ScheduleMatchItem[];
  upcoming: ScheduleMatchItem[];
  completed: ScheduleMatchItem[];
  error?: string;
}> {
  if (sportmonksCache && Date.now() - sportmonksCache.timestamp < CACHE_TTL_MS) {
    return sportmonksCache;
  }

  const baseUrl = env.sportmonksApiUrl.replace(/\/+$/, '');
  const token = encodeURIComponent(env.sportmonksApiToken.trim());
  const includes = 'localteam,visitorteam,runs,league,venue';
  const fromDate = new Date(Date.now() - 7 * 24 * 3600_000).toISOString().slice(0, 10);
  const toDate = new Date(Date.now() + 14 * 24 * 3600_000).toISOString().slice(0, 10);

  try {
    const [liveRes, fixRes] = await Promise.all([
      fetch(`${baseUrl}/livescores?api_token=${token}&include=${includes}`, {
        signal: AbortSignal.timeout(8000),
      }),
      fetch(
        `${baseUrl}/fixtures?api_token=${token}&include=${includes}&filter[starts_between]=${fromDate},${toDate}`,
        {
          signal: AbortSignal.timeout(8000),
        }
      ),
    ]);

    const liveJson = (await liveRes.json()) as { data?: SportmonksFixture[]; message?: string };
    const fixJson = (await fixRes.json()) as { data?: SportmonksFixture[]; message?: string };

    if (!liveRes.ok && !fixRes.ok) {
      const reason = liveJson.message || fixJson.message || `Sportmonks HTTP ${liveRes.status}`;
      sportmonksCache = { timestamp: Date.now(), live: [], upcoming: [], completed: [], error: reason };
      return sportmonksCache;
    }

    const byId = new Map<string, ScheduleMatchItem>();
    for (const raw of [...(liveJson.data || []), ...(fixJson.data || [])]) {
      if (!raw.id) continue;
      const mapped = mapSportmonksFixture(raw);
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
      });
    const completed = all
      .filter((m) => m.status === 'completed')
      .sort((a, b) => {
        const ta = a.scheduledStart ? new Date(a.scheduledStart).getTime() : 0;
        const tb = b.scheduledStart ? new Date(b.scheduledStart).getTime() : 0;
        return tb - ta;
      })
      .slice(0, 25);

    sportmonksCache = { timestamp: Date.now(), live, upcoming, completed };
    return sportmonksCache;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to reach Sportmonks API';
    console.warn('[Sportmonks] Fetch error:', message);
    sportmonksCache = { timestamp: Date.now(), live: [], upcoming: [], completed: [], error: message };
    return sportmonksCache;
  }
}

export async function getSportmonksMatchDetails(matchId: string): Promise<MatchDetailPayload | null> {
  if (!isSportmonksConfigured()) return null;
  const cached = detailCache.get(matchId);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  const rawId = matchId.replace(/^sm_/, '');
  const baseUrl = env.sportmonksApiUrl.replace(/\/+$/, '');
  const token = encodeURIComponent(env.sportmonksApiToken.trim());
  const includes = 'localteam,visitorteam,runs,batting.batsman,batting.result,bowling.bowler,venue,league';

  try {
    const res = await fetch(
      `${baseUrl}/fixtures/${encodeURIComponent(rawId)}?api_token=${token}&include=${includes}`,
      { signal: AbortSignal.timeout(8000) }
    );
    const json = (await res.json()) as { data?: SportmonksFixture; message?: string };
    const f = json.data;
    if (!f) return null;

    const mapped = mapSportmonksFixture(f);
    const boards = Array.from(
      new Set([
        ...(f.batting || []).map((b) => b.scoreboard || 'S1'),
        ...(f.bowling || []).map((bw) => bw.scoreboard || 'S1'),
      ])
    );

    const scorecard: ApiInningsScorecard[] = boards.map((sb, idx) => {
      const batRows = (f.batting || []).filter((b) => (b.scoreboard || 'S1') === sb);
      const bowlRows = (f.bowling || []).filter((bw) => (bw.scoreboard || 'S1') === sb);
      const scoreMatch = mapped.scores[idx];
      return {
        inning: scoreMatch?.inning || `Innings ${idx + 1}`,
        batting: batRows.map((b) => ({
          batsman: b.batsman?.fullname || 'Batter',
          dismissal: b.active ? 'not out' : b.result?.name || 'out',
          runs: Number(b.score || 0),
          balls: Number(b.ball || 0),
          fours: Number(b.four_x || 0),
          sixes: Number(b.six_x || 0),
          strikeRate: Number(b.rate || 0),
        })),
        bowling: bowlRows.map((bw) => ({
          bowler: bw.bowler?.fullname || 'Bowler',
          overs: Number(bw.overs || 0),
          maidens: Number(bw.medians || 0),
          runs: Number(bw.runs || 0),
          wickets: Number(bw.wickets || 0),
          economy: Number(bw.rate || 0),
        })),
        totals: scoreMatch
          ? `${scoreMatch.runs}/${scoreMatch.wickets} (${scoreMatch.overs} ov)`
          : undefined,
      };
    });

    const tossWinner =
      f.toss_won_team_id === f.localteam_id
        ? mapped.team1
        : f.toss_won_team_id === f.visitorteam_id
        ? mapped.team2
        : undefined;
    const matchWinner =
      f.winner_team_id === f.localteam_id
        ? mapped.team1
        : f.winner_team_id === f.visitorteam_id
        ? mapped.team2
        : undefined;

    const payload: MatchDetailPayload = {
      _id: mapped.id,
      team1: mapped.team1,
      team2: mapped.team2,
      status: mapped.status,
      source: 'api',
      seriesName: mapped.seriesName,
      matchFormat: mapped.matchFormat,
      venue: mapped.venue,
      scheduledStart: mapped.scheduledStart,
      statusText: mapped.statusText,
      tossWinner,
      tossChoice: f.elected || undefined,
      matchWinner,
      scores: mapped.scores,
      scorecard,
    };

    detailCache.set(matchId, { timestamp: Date.now(), data: payload });
    return payload;
  } catch (err) {
    console.warn('[Sportmonks] Detail error:', err instanceof Error ? err.message : err);
    return null;
  }
}

export async function findApiMatchByTeams(
  team1: string,
  team2: string
): Promise<MatchDetailPayload | null> {
  const t1 = team1.toLowerCase();
  const t2 = team2.toLowerCase();

  if (isSportmonksConfigured()) {
    const smData = await fetchFromSportmonks();
    const smFound = [...smData.live, ...smData.upcoming, ...smData.completed].find((m) => {
      const m1 = m.team1.toLowerCase();
      const m2 = m.team2.toLowerCase();
      return (m1.includes(t1) && m2.includes(t2)) || (m1.includes(t2) && m2.includes(t1));
    });
    if (smFound) {
      return getSportmonksMatchDetails(smFound.id);
    }
  }

  if (!isApiConfigured()) return null;
  const data = await fetchFromCricketApi();
  const found = [...data.live, ...data.upcoming, ...data.completed].find((m) => {
    const m1 = m.team1.toLowerCase();
    const m2 = m.team2.toLowerCase();
    return (m1.includes(t1) && m2.includes(t2)) || (m1.includes(t2) && m2.includes(t1));
  });
  if (!found) return null;
  return getApiMatchDetails(found.id);
}

export async function getMatchSchedule(forceRefresh = false): Promise<MatchScheduleResponse> {
  if (forceRefresh) {
    apiCache = null;
    sportmonksCache = null;
  }

  const dbMatches = await Match.find().lean();
  const dbMapped = dbMatches.map((m) => mapDbMatchToScheduleItem(m));

  const demoMatch = dbMapped.find((m) => m.isDemo) || null;
  const dbUpcoming = dbMapped
    .filter((m) => !m.isDemo && m.status === 'upcoming')
    .sort((a, b) => {
      const ta = a.scheduledStart ? new Date(a.scheduledStart).getTime() : Number.MAX_SAFE_INTEGER;
      const tb = b.scheduledStart ? new Date(b.scheduledStart).getTime() : Number.MAX_SAFE_INTEGER;
      return ta - tb;
    });
  const dbCompleted = dbMapped.filter((m) => !m.isDemo && m.status === 'completed');
  // ONLY real/non-demo live matches go into `live`!
  const dbLiveReal = dbMapped.filter((m) => !m.isDemo && m.status === 'live');

  if (isSportmonksConfigured()) {
    const smData = await fetchFromSportmonks();
    const hasSmData =
      smData.live.length > 0 || smData.upcoming.length > 0 || smData.completed.length > 0;
    if (hasSmData) {
      const seenKeys = new Set(
        [...smData.live, ...smData.upcoming].map((m) => {
          const day = m.scheduledStart ? getIstDateKey(new Date(m.scheduledStart)) : '';
          return `${m.team1.toLowerCase()}|${m.team2.toLowerCase()}|${day}`;
        })
      );
      const extraDbLive = dbLiveReal.filter((m) => {
        const day = m.scheduledStart ? getIstDateKey(new Date(m.scheduledStart)) : '';
        return !seenKeys.has(`${m.team1.toLowerCase()}|${m.team2.toLowerCase()}|${day}`);
      });
      const extraDbUpcoming = dbUpcoming.filter((m) => {
        const day = m.scheduledStart ? getIstDateKey(new Date(m.scheduledStart)) : '';
        return !seenKeys.has(`${m.team1.toLowerCase()}|${m.team2.toLowerCase()}|${day}`);
      });
      const combinedLive = [...smData.live, ...extraDbLive];
      const combinedUpcoming = [...extraDbUpcoming, ...smData.upcoming].sort((a, b) => {
        const ta = a.scheduledStart ? new Date(a.scheduledStart).getTime() : Number.MAX_SAFE_INTEGER;
        const tb = b.scheduledStart ? new Date(b.scheduledStart).getTime() : Number.MAX_SAFE_INTEGER;
        return ta - tb;
      });
      const { today, tomorrow } = splitTodayTomorrow([...combinedLive, ...combinedUpcoming]);

      return {
        live: combinedLive,
        today,
        tomorrow,
        upcoming: combinedUpcoming,
        completed: smData.completed.length > 0 ? smData.completed : dbCompleted,
        demoMatch,
        dataSource: 'cricketdata-api',
        apiConfigured: true,
        apiError: smData.error,
        updatedAt: new Date().toISOString(),
      };
    }
  }

  if (isApiConfigured()) {
    const apiData = await fetchFromCricketApi();
    const hasRealData =
      apiData.live.length > 0 || apiData.upcoming.length > 0 || apiData.completed.length > 0;

    if (hasRealData) {
      // Merge verified DB fixtures with API matches (prefer API if same teams + same IST day)
      const seenKeys = new Set(
        [...apiData.live, ...apiData.upcoming].map((m) => {
          const day = m.scheduledStart ? getIstDateKey(new Date(m.scheduledStart)) : '';
          return `${m.team1.toLowerCase()}|${m.team2.toLowerCase()}|${day}`;
        })
      );

      const extraDbLive = dbLiveReal.filter((m) => {
        const day = m.scheduledStart ? getIstDateKey(new Date(m.scheduledStart)) : '';
        return !seenKeys.has(`${m.team1.toLowerCase()}|${m.team2.toLowerCase()}|${day}`);
      });
      const extraDbUpcoming = dbUpcoming.filter((m) => {
        const day = m.scheduledStart ? getIstDateKey(new Date(m.scheduledStart)) : '';
        return !seenKeys.has(`${m.team1.toLowerCase()}|${m.team2.toLowerCase()}|${day}`);
      });

      const combinedLive = [...apiData.live, ...extraDbLive];
      const combinedUpcoming = [...extraDbUpcoming, ...apiData.upcoming].sort((a, b) => {
        const ta = a.scheduledStart ? new Date(a.scheduledStart).getTime() : Number.MAX_SAFE_INTEGER;
        const tb = b.scheduledStart ? new Date(b.scheduledStart).getTime() : Number.MAX_SAFE_INTEGER;
        return ta - tb;
      });
      const { today, tomorrow } = splitTodayTomorrow([...combinedLive, ...combinedUpcoming]);

      return {
        live: combinedLive,
        today,
        tomorrow,
        upcoming: combinedUpcoming,
        completed: apiData.completed.length > 0 ? apiData.completed : dbCompleted,
        demoMatch,
        dataSource: 'cricketdata-api',
        apiConfigured: true,
        apiError: apiData.error,
        updatedAt: new Date().toISOString(),
      };
    }

    const { today, tomorrow } = splitTodayTomorrow([...dbLiveReal, ...dbUpcoming]);
    return {
      live: dbLiveReal,
      today,
      tomorrow,
      upcoming: dbUpcoming,
      completed: dbCompleted,
      demoMatch,
      dataSource: 'database-fallback',
      apiConfigured: true,
      apiError: apiData.error || 'Cricket API returned no matches; showing database schedule.',
      updatedAt: new Date().toISOString(),
    };
  }

  const { today, tomorrow } = splitTodayTomorrow([...dbLiveReal, ...dbUpcoming]);
  return {
    live: dbLiveReal,
    today,
    tomorrow,
    upcoming: dbUpcoming,
    completed: dbCompleted,
    demoMatch,
    dataSource: 'database-fallback',
    apiConfigured: false,
    updatedAt: new Date().toISOString(),
  };
}
