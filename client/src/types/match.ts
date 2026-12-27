export type CricketFormat = 'T20' | 'ODI' | 'Test' | 'All Formats';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'fan' | 'admin';
  bio?: string;
  favoriteTeam?: string;
  favoritePlayer?: string;
  favoriteFormat?: CricketFormat;
  location?: string;
  favoriteMoment?: string;
  avatarColor?: string;
  notificationsEnabled?: boolean;
  createdAt?: string;
}

export interface UserStats {
  totalPoints: number;
  totalPredictions: number;
  correctPredictions: number;
  scoredPredictions: number;
  chatMessagesCount: number;
  rank: number | null;
}

export interface ProfileUpdateInput {
  name?: string;
  bio?: string;
  favoriteTeam?: string;
  favoritePlayer?: string;
  favoriteFormat?: CricketFormat;
  location?: string;
  favoriteMoment?: string;
  avatarColor?: string;
  notificationsEnabled?: boolean;
}

export interface BatterStat {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  isOut: boolean;
}

export interface BowlerStat {
  name: string;
  overs: number;
  balls: number;
  runsConceded: number;
  wickets: number;
}

export interface MatchData {
  _id: string;
  team1: string;
  team2: string;
  status: 'live' | 'upcoming' | 'paused' | 'completed';
  source?: 'simulator' | 'api' | 'manual';
  seriesName?: string;
  matchFormat?: 'T20' | 'ODI' | 'Test';
  venue?: string;
  scheduledStart?: string;
  statusText?: string;
  currentInnings: 1 | 2;
  battingTeam: string;
  bowlingTeam: string;
  totalRuns: number;
  wickets: number;
  legalBalls: number;
  currentOver: number;
  currentBall: number;
  overs: string;
  runRate: number;
  targetScore: number | null;
  requiredRunRate: number | null;
  striker: string;
  nonStriker: string;
  currentBowler: string;
  lastSeq: number;
  cycle?: number;
  recentBalls: string[];
  batters: BatterStat[];
  bowlers: BowlerStat[];
  inningsSummary?: string;
  inningsHighlights?: string[];
  firstInningsSummary?: string;
  firstInningsScore?: string;
}

export interface BallItem {
  seq: number;
  innings: 1 | 2;
  over: number;
  ball: number;
  batter: string;
  bowler: string;
  batterRuns: number;
  totalRuns: number;
  extras: { type: string | null; runs: number };
  isLegal: boolean;
  isWicket: boolean;
  wicketType?: string;
  commentary?: string;
  commentaryStatus?: 'pending' | 'completed' | 'unavailable';
  timestamp: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  totalPoints: number;
  correctPredictions: number;
  totalPredictions: number;
}

export interface ChatItem {
  _id: string;
  userId: string;
  username: string;
  text: string;
  createdAt: string;
}

export interface PredictionItem {
  _id: string;
  cycle?: number;
  innings: 1 | 2;
  over: number;
  bucket: '0-5' | '6-10' | '11+';
  points: number;
  status: 'pending' | 'scored';
}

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
