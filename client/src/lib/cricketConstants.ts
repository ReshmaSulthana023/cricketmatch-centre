import { CricketFormat } from '@/types/match';

export const CRICKET_TEAMS: Array<{ name: string; code: string; accent: string }> = [
  { name: 'India', code: 'IND', accent: '#3B82F6' },
  { name: 'Australia', code: 'AUS', accent: '#F59E0B' },
  { name: 'England', code: 'ENG', accent: '#EF4444' },
  { name: 'South Africa', code: 'SA', accent: '#10B981' },
  { name: 'New Zealand', code: 'NZ', accent: '#94A3B8' },
  { name: 'Pakistan', code: 'PAK', accent: '#22C55E' },
  { name: 'Sri Lanka', code: 'SL', accent: '#2563EB' },
  { name: 'West Indies', code: 'WI', accent: '#9F1239' },
  { name: 'Chennai Super Kings', code: 'CSK', accent: '#EAB308' },
  { name: 'Royal Challengers Bengaluru', code: 'RCB', accent: '#DC2626' },
  { name: 'Mumbai Indians', code: 'MI', accent: '#0284C7' },
  { name: 'Kolkata Knight Riders', code: 'KKR', accent: '#7C3AED' },
  { name: 'Sunrisers Hyderabad', code: 'SRH', accent: '#F97316' },
  { name: 'Rajasthan Royals', code: 'RR', accent: '#EC4899' },
  { name: 'Delhi Capitals', code: 'DC', accent: '#2563EB' },
  { name: 'Gujarat Titans', code: 'GT', accent: '#0E7490' },
  { name: 'Punjab Kings', code: 'PBKS', accent: '#E11D48' },
  { name: 'Lucknow Super Giants', code: 'LSG', accent: '#06B6D4' },
];

export const POPULAR_PLAYERS: string[] = [
  'Virat Kohli',
  'Rohit Sharma',
  'Jasprit Bumrah',
  'MS Dhoni',
  'Suryakumar Yadav',
  'Hardik Pandya',
  'Ravindra Jadeja',
  'Rishabh Pant',
  'Yashasvi Jaiswal',
  'Travis Head',
  'Pat Cummins',
  'Mitchell Starc',
  'Steve Smith',
  'Glenn Maxwell',
  'Ben Stokes',
  'Joe Root',
  'Kane Williamson',
];

export const CRICKET_FORMATS: CricketFormat[] = ['T20', 'ODI', 'Test', 'All Formats'];

export const AVATAR_COLORS = [
  '#10B981',
  '#3B82F6',
  '#F59E0B',
  '#EC4899',
  '#8B5CF6',
  '#06B6D4',
  '#EF4444',
];

export function getInitials(name?: string): string {
  if (!name) return 'KB';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
