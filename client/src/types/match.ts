export interface User {
  id: string;
  name: string;
  email: string;
  role: 'fan' | 'admin';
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
  status: 'live' | 'paused' | 'completed';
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
  recentBalls: string[];
  batters: BatterStat[];
  bowlers: BowlerStat[];
  inningsSummary?: string;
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
  innings: 1 | 2;
  over: number;
  bucket: '0-5' | '6-10' | '11+';
  points: number;
  status: 'pending' | 'scored';
}
