import { Match, IMatch } from '../models/Match';
import { Ball } from '../models/Ball';
import {
  applyDeliveryToState,
  calculateRequiredRunRate,
  calculateRunRate,
  DeliveryInput,
  formatOvers,
} from '../services/cricketScoring';
import { broadcastMatchEvent } from '../sockets/hub';
import { scoreOverPredictions } from '../services/predictionService';
import { generateBallCommentaryAsync, generateInningsSummaryAsync } from '../ai/aiService';

const INDIA_BATTERS = [
  'Rohit Sharma',
  'Yashasvi Jaiswal',
  'Virat Kohli',
  'Suryakumar Yadav',
  'Rishabh Pant',
  'Hardik Pandya',
  'Ravindra Jadeja',
  'Axar Patel',
  'Kuldeep Yadav',
  'Jasprit Bumrah',
  'Arshdeep Singh',
];

const AUSTRALIA_BATTERS = [
  'Travis Head',
  'Mitchell Marsh',
  'Steve Smith',
  'Glenn Maxwell',
  'Marcus Stoinis',
  'Tim David',
  'Matthew Wade',
  'Pat Cummins',
  'Mitchell Starc',
  'Adam Zampa',
  'Josh Hazlewood',
];

const INDIA_BOWLERS = ['Jasprit Bumrah', 'Arshdeep Singh', 'Hardik Pandya', 'Kuldeep Yadav', 'Axar Patel'];
const AUSTRALIA_BOWLERS = ['Mitchell Starc', 'Pat Cummins', 'Josh Hazlewood', 'Adam Zampa', 'Glenn Maxwell'];

const WICKET_TYPES = ['caught', 'bowled', 'lbw', 'run out', 'stumped'];

function pickRandomDelivery(): DeliveryInput {
  const r = Math.random();
  if (r < 0.34) return { batterRuns: 0, extraType: null, extraRuns: 0, isWicket: false };
  if (r < 0.66) return { batterRuns: 1, extraType: null, extraRuns: 0, isWicket: false };
  if (r < 0.76) return { batterRuns: 2, extraType: null, extraRuns: 0, isWicket: false };
  if (r < 0.78) return { batterRuns: 3, extraType: null, extraRuns: 0, isWicket: false };
  if (r < 0.88) return { batterRuns: 4, extraType: null, extraRuns: 0, isWicket: false };
  if (r < 0.93) return { batterRuns: 6, extraType: null, extraRuns: 0, isWicket: false };
  if (r < 0.96) {
    return {
      batterRuns: 0,
      extraType: null,
      extraRuns: 0,
      isWicket: true,
      wicketType: WICKET_TYPES[Math.floor(Math.random() * WICKET_TYPES.length)],
    };
  }
  if (r < 0.975) return { batterRuns: 0, extraType: 'wide', extraRuns: 1, isWicket: false };
  if (r < 0.985) return { batterRuns: 1, extraType: 'noball', extraRuns: 1, isWicket: false };
  if (r < 0.993) return { batterRuns: 0, extraType: 'bye', extraRuns: 1, isWicket: false };
  return { batterRuns: 0, extraType: 'legbye', extraRuns: 1, isWicket: false };
}

class MatchSimulator {
  private timers: Map<string, NodeJS.Timeout> = new Map();
  private runningMatches: Set<string> = new Set();
  private stepping: Set<string> = new Set();

  async ensureDemoMatch(): Promise<IMatch> {
    let match = await Match.findById('demo');
    if (!match) {
      match = await Match.create({
        _id: 'demo',
        team1: 'India',
        team2: 'Australia',
        status: 'live',
        source: 'simulator',
        seriesName: 'Krikbuzz Live Always-On Demo',
        matchFormat: 'T20',
        venue: 'Wankhede Stadium, Mumbai',
        statusText: 'Live simulated T20 match (loops continuously)',
        currentInnings: 1,
        battingTeam: 'India',
        bowlingTeam: 'Australia',
        totalRuns: 0,
        wickets: 0,
        legalBalls: 0,
        currentOver: 0,
        currentBall: 0,
        targetScore: null,
        striker: INDIA_BATTERS[0],
        nonStriker: INDIA_BATTERS[1],
        currentBowler: AUSTRALIA_BOWLERS[0],
        lastSeq: 0,
        cycle: 1,
        cycleStartSeq: 0,
        inningsStartSeq: 0,
        recentBalls: [],
        batters: [
          { name: INDIA_BATTERS[0], runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false },
          { name: INDIA_BATTERS[1], runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false },
        ],
        bowlers: [
          { name: AUSTRALIA_BOWLERS[0], overs: 0, balls: 0, runsConceded: 0, wickets: 0 },
        ],
      });
    }
    return match;
  }

  start(matchId = 'demo', intervalMs = 3000): void {
    if (this.timers.has(matchId)) return;
    this.runningMatches.add(matchId);

    const timer = setInterval(() => {
      this.step(matchId).catch((err) => {
        console.error(`[Simulator:${matchId}] Step error:`, err);
      });
    }, intervalMs);

    this.timers.set(matchId, timer);
    console.log(`[Simulator] Started for match "${matchId}" (${intervalMs}ms interval)`);
  }

  pause(matchId = 'demo'): void {
    const timer = this.timers.get(matchId);
    if (timer) {
      clearInterval(timer);
      this.timers.delete(matchId);
    }
    this.runningMatches.delete(matchId);
    Match.findByIdAndUpdate(matchId, { status: 'paused' }).catch(() => {});
  }

  async reset(matchId = 'demo', restartTimer = true): Promise<IMatch> {
    this.pause(matchId);
    const existing = await Match.findById(matchId);
    const nextSeq = existing ? existing.lastSeq : 0;
    const nextCycle = (existing?.cycle || 1) + 1;

    await Match.findByIdAndUpdate(
      matchId,
      {
        status: 'live',
        currentInnings: 1,
        battingTeam: 'India',
        bowlingTeam: 'Australia',
        totalRuns: 0,
        wickets: 0,
        legalBalls: 0,
        currentOver: 0,
        currentBall: 0,
        targetScore: null,
        striker: INDIA_BATTERS[0],
        nonStriker: INDIA_BATTERS[1],
        currentBowler: AUSTRALIA_BOWLERS[0],
        lastSeq: nextSeq,
        cycle: nextCycle,
        cycleStartSeq: nextSeq,
        inningsStartSeq: nextSeq,
        recentBalls: [],
        batters: [
          { name: INDIA_BATTERS[0], runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false },
          { name: INDIA_BATTERS[1], runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false },
        ],
        bowlers: [
          { name: AUSTRALIA_BOWLERS[0], overs: 0, balls: 0, runsConceded: 0, wickets: 0 },
        ],
        inningsSummary: undefined,
        inningsHighlights: [],
        firstInningsSummary: undefined,
        firstInningsScore: undefined,
      },
      { upsert: true }
    );

    const updated = (await Match.findById(matchId).lean())!;

    broadcastMatchEvent(matchId, 'match_update', {
      matchId,
      reason: 'reset',
      match: {
        ...updated,
        overs: formatOvers(updated.legalBalls),
        runRate: calculateRunRate(updated.totalRuns, updated.legalBalls),
        requiredRunRate: calculateRequiredRunRate(updated.targetScore, updated.totalRuns, updated.legalBalls),
      },
    });

    if (restartTimer) {
      this.start(matchId);
    }
    return updated;
  }

  isRunning(matchId = 'demo'): boolean {
    return this.runningMatches.has(matchId);
  }

  async step(matchId = 'demo'): Promise<void> {
    // Per-match mutex prevents duplicate seq collisions if timer & admin step overlap
    if (this.stepping.has(matchId)) return;
    this.stepping.add(matchId);

    try {
      const match = await Match.findById(matchId);
      if (!match || match.status !== 'live') return;

      const battingPool = match.battingTeam === match.team1 ? INDIA_BATTERS : AUSTRALIA_BATTERS;
      const bowlingPool = match.bowlingTeam === match.team1 ? INDIA_BOWLERS : AUSTRALIA_BOWLERS;

      const delivery = pickRandomDelivery();

      const nextBatterIdx = Math.min(match.wickets + 2, battingPool.length - 1);
      const nextBatterName = delivery.isWicket ? battingPool[nextBatterIdx] : undefined;
      const nextBowlerName = bowlingPool[(match.currentOver + 1) % bowlingPool.length];

      const result = applyDeliveryToState(
        {
          totalRuns: match.totalRuns,
          wickets: match.wickets,
          legalBalls: match.legalBalls,
          currentOver: match.currentOver,
          currentBall: match.currentBall,
          striker: match.striker,
          nonStriker: match.nonStriker,
          currentBowler: match.currentBowler,
          recentBalls: match.recentBalls,
          batters: match.batters,
          bowlers: match.bowlers,
        },
        delivery,
        nextBatterName,
        nextBowlerName
      );

      const seq = match.lastSeq + 1;
      const oversStr = formatOvers(result.nextState.legalBalls);
      const runRate = calculateRunRate(result.nextState.totalRuns, result.nextState.legalBalls);
      const reqRunRate = calculateRequiredRunRate(
        match.targetScore,
        result.nextState.totalRuns,
        result.nextState.legalBalls
      );

      // 1. Persist Ball first
      const ballDoc = await Ball.create({
        matchId,
        seq,
        innings: match.currentInnings,
        over: result.deliveryOver,
        ball: result.deliveryBall,
        batter: match.striker,
        bowler: match.currentBowler,
        batterRuns: delivery.batterRuns,
        totalRuns: result.totalDeliveryRuns,
        extras: {
          type: delivery.extraType,
          runs: delivery.extraRuns,
        },
        isLegal: result.isLegal,
        isWicket: delivery.isWicket,
        wicketType: delivery.wicketType,
        scoreboardSnapshot: {
          totalRuns: result.nextState.totalRuns,
          wickets: result.nextState.wickets,
          legalBalls: result.nextState.legalBalls,
          overs: oversStr,
          runRate,
        },
        timestamp: new Date(),
      });

      // 2. Update Match scoreboard
      await Match.findByIdAndUpdate(matchId, {
        totalRuns: result.nextState.totalRuns,
        wickets: result.nextState.wickets,
        legalBalls: result.nextState.legalBalls,
        currentOver: result.nextState.currentOver,
        currentBall: result.nextState.currentBall,
        striker: result.nextState.striker,
        nonStriker: result.nextState.nonStriker,
        currentBowler: result.nextState.currentBowler,
        recentBalls: result.nextState.recentBalls,
        batters: result.nextState.batters,
        bowlers: result.nextState.bowlers,
        lastSeq: seq,
      });

      // 3. Broadcast Ball immediately (< 1s)
      broadcastMatchEvent(matchId, 'ball', {
        type: 'ball',
        seq,
        matchId,
        data: {
          innings: match.currentInnings,
          over: result.deliveryOver,
          ball: result.deliveryBall,
          batter: match.striker,
          bowler: match.currentBowler,
          batterRuns: delivery.batterRuns,
          runs: result.totalDeliveryRuns,
          extras: { type: delivery.extraType, runs: delivery.extraRuns },
          isLegal: result.isLegal,
          wicket: delivery.isWicket,
          wicketType: delivery.wicketType,
          scoreboard: {
            totalRuns: result.nextState.totalRuns,
            wickets: result.nextState.wickets,
            legalBalls: result.nextState.legalBalls,
            overs: oversStr,
            runRate,
            requiredRunRate: reqRunRate,
            currentOver: result.nextState.currentOver,
            currentBall: result.nextState.currentBall,
            battingTeam: match.battingTeam,
            bowlingTeam: match.bowlingTeam,
            targetScore: match.targetScore,
            striker: result.nextState.striker,
            nonStriker: result.nextState.nonStriker,
            currentBowler: result.nextState.currentBowler,
            recentBalls: result.nextState.recentBalls,
            batters: result.nextState.batters,
            bowlers: result.nextState.bowlers,
          },
          timestamp: ballDoc.timestamp,
        },
      });

      // 4. Trigger async AI commentary (never blocks the live feed)
      generateBallCommentaryAsync(matchId, seq, {
        innings: match.currentInnings,
        over: result.deliveryOver,
        ball: result.deliveryBall,
        batter: match.striker,
        bowler: match.currentBowler,
        runs: result.totalDeliveryRuns,
        wicket: delivery.isWicket,
        wicketType: delivery.wicketType,
        extraType: delivery.extraType,
      });

      // 5. Score predictions if over completed
      if (result.overCompleted) {
        scoreOverPredictions(
          matchId,
          match.cycle || 1,
          match.currentInnings,
          result.completedOverNumber,
          match.inningsStartSeq || 0
        );
      }

      // 6. Check innings / match end
      const inningsEnded =
        result.nextState.wickets >= 10 ||
        result.nextState.legalBalls >= 120 ||
        (match.currentInnings === 2 &&
          match.targetScore !== null &&
          result.nextState.totalRuns >= match.targetScore);

      if (inningsEnded) {
        const snapshot = {
          innings: match.currentInnings,
          battingTeam: match.battingTeam,
          bowlingTeam: match.bowlingTeam,
          totalRuns: result.nextState.totalRuns,
          wickets: result.nextState.wickets,
          legalBalls: result.nextState.legalBalls,
          batters: result.nextState.batters,
          bowlers: result.nextState.bowlers,
          inningsStartSeq: match.inningsStartSeq || 0,
        };
        generateInningsSummaryAsync(matchId, snapshot);

        if (match.currentInnings === 1) {
          const target = result.nextState.totalRuns + 1;
          const firstInningsScore = `${match.battingTeam} ${result.nextState.totalRuns}/${result.nextState.wickets} (${oversStr} ov)`;
          await Match.findByIdAndUpdate(matchId, {
            currentInnings: 2,
            battingTeam: match.team2,
            bowlingTeam: match.team1,
            totalRuns: 0,
            wickets: 0,
            legalBalls: 0,
            currentOver: 0,
            currentBall: 0,
            targetScore: target,
            inningsStartSeq: seq,
            firstInningsScore,
            striker: AUSTRALIA_BATTERS[0],
            nonStriker: AUSTRALIA_BATTERS[1],
            currentBowler: INDIA_BOWLERS[0],
            recentBalls: [],
            batters: [
              { name: AUSTRALIA_BATTERS[0], runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false },
              { name: AUSTRALIA_BATTERS[1], runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false },
            ],
            bowlers: [{ name: INDIA_BOWLERS[0], overs: 0, balls: 0, runsConceded: 0, wickets: 0 }],
          });

          const updated = await Match.findById(matchId).lean();
          if (updated) {
            broadcastMatchEvent(matchId, 'match_update', {
              matchId,
              reason: 'innings_change',
              match: {
                ...updated,
                overs: formatOvers(updated.legalBalls),
                runRate: calculateRunRate(updated.totalRuns, updated.legalBalls),
                requiredRunRate: calculateRequiredRunRate(
                  updated.targetScore,
                  updated.totalRuns,
                  updated.legalBalls
                ),
              },
            });
          }
        } else {
          // Restart demo match cycle after 2nd innings completes, keeping seq monotonically increasing
          await this.reset(matchId, this.runningMatches.has(matchId));
        }
      }
    } finally {
      this.stepping.delete(matchId);
    }
  }
}

export const matchSimulator = new MatchSimulator();
