import Groq from 'groq-sdk';
import { env } from '../config/env';
import { Commentary } from '../models/Commentary';
import { IBatterStat, IBowlerStat, Match } from '../models/Match';
import { Ball } from '../models/Ball';
import { broadcastMatchEvent } from '../sockets/hub';
import { calculateRequiredRunRate, calculateRunRate, formatOvers } from '../services/cricketScoring';

let groqClient: Groq | null = null;

function getGroq(): Groq | null {
  if (!env.groqApiKey || env.groqApiKey === 'your_groq_api_key_here') {
    return null;
  }
  if (!groqClient) {
    groqClient = new Groq({ apiKey: env.groqApiKey });
  }
  return groqClient;
}

const REFUSAL_MESSAGE = "I don't have enough match data to answer that question accurately.";

export interface BallCommentaryContext {
  innings: 1 | 2;
  over: number;
  ball: number;
  batter: string;
  bowler: string;
  runs: number;
  wicket: boolean;
  wicketType?: string;
  extraType: string | null;
}

export function generateBallCommentaryAsync(
  matchId: string,
  seq: number,
  ctx: BallCommentaryContext
): void {
  // Fire and forget — never blocks the live ball feed
  setImmediate(async () => {
    try {
      await Commentary.updateOne(
        { matchId, seq },
        { $setOnInsert: { matchId, seq, text: '', status: 'pending' } },
        { upsert: true }
      );

      const groq = getGroq();
      let text = '';

      if (groq) {
        const prompt = `Write exactly ONE short, exciting cricket commentary sentence (max 20 words) describing ONLY this delivery. Do NOT invent any statistics, scores, records, or player history.
Over: ${ctx.over}.${ctx.ball}
Batter: ${ctx.batter}
Bowler: ${ctx.bowler}
Runs on this ball: ${ctx.runs}
Wicket: ${ctx.wicket ? `Yes (${ctx.wicketType || 'out'})` : 'No'}
Extra: ${ctx.extraType || 'None'}`;

        const completion = await groq.chat.completions.create({
          model: env.aiModel,
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.6,
          max_tokens: 60,
        });
        text = completion.choices[0]?.message?.content?.trim() || '';
      } else {
        // Deterministic fallback grounded strictly in delivery data
        if (ctx.wicket) {
          text = `WICKET! ${ctx.bowler} strikes! ${ctx.batter} is ${ctx.wicketType || 'out'} at ${ctx.over}.${ctx.ball}!`;
        } else if (ctx.runs === 6) {
          text = `MASSIVE SIX! ${ctx.batter} launches ${ctx.bowler} over the boundary!`;
        } else if (ctx.runs === 4) {
          text = `FOUR! Crisp boundary by ${ctx.batter} off ${ctx.bowler}.`;
        } else if (ctx.extraType) {
          text = `${ctx.extraType.toUpperCase()}! ${ctx.runs} extra run${ctx.runs !== 1 ? 's' : ''} added to the score.`;
        } else if (ctx.runs === 0) {
          text = `Dot ball! Tight delivery from ${ctx.bowler} to ${ctx.batter}.`;
        } else {
          text = `${ctx.batter} picks up ${ctx.runs} run${ctx.runs > 1 ? 's' : ''} off ${ctx.bowler}.`;
        }
      }

      if (!text) {
        await Commentary.updateOne({ matchId, seq }, { $set: { status: 'unavailable' } });
        return;
      }

      await Commentary.updateOne(
        { matchId, seq },
        { $set: { text, status: 'completed' } }
      );

      broadcastMatchEvent(matchId, 'commentary', {
        type: 'commentary',
        seq,
        matchId,
        text,
        status: 'completed',
      });
    } catch (err) {
      console.error(`[AI] Commentary error for seq ${seq}:`, err);
      await Commentary.updateOne({ matchId, seq }, { $set: { status: 'unavailable' } }).catch(() => {});
    }
  });
}

// Word-boundary regex patterns prevent false positives like "audience" matching "die"
const BLOCKED_PATTERNS: RegExp[] = [
  /\bfuck(?:ing|ed|er|s)?\b/i,
  /\bshit(?:ty|head)?\b/i,
  /\bbitch(?:es)?\b/i,
  /\basshole(?:s)?\b/i,
  /\bbastard(?:s)?\b/i,
  /\bidiot(?:s|ic)?\b/i,
  /\bmoron(?:s|ic)?\b/i,
  /\bkill\s+yourself\b/i,
  /\bkys\b/i,
  /\bslur\b/i,
  /\bdie\s+(?:you|loser|idiot)\b/i,
  /\bgo\s+die\b/i,
  /\bdeath\s+threat\b/i,
  /\btrash\s+human\b/i,
  /\bshut\s+up\s+(?:idiot|loser|fool)\b/i,
];

export function checkDeterministicModeration(text: string): { allowed: boolean; reason?: string } {
  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(text)) {
      return { allowed: false, reason: 'Inappropriate or abusive language detected' };
    }
  }
  return { allowed: true };
}

export async function moderateChatMessage(text: string): Promise<{ allowed: boolean; reason?: string }> {
  const local = checkDeterministicModeration(text);
  if (!local.allowed) return local;

  const groq = getGroq();
  if (!groq) {
    return { allowed: true };
  }

  try {
    const completion = await groq.chat.completions.create({
      model: env.aiModel,
      messages: [
        {
          role: 'system',
          content:
            'You are a strict chat moderator for a live cricket app. Reply with ONLY "SAFE" or "UNSAFE". Mark UNSAFE if the message contains abusive language, harassment, slurs, hate speech, threats, or explicitly harmful content. Friendly cricket banter and cheering are SAFE.',
        },
        { role: 'user', content: text },
      ],
      temperature: 0,
      max_tokens: 10,
    });

    const verdict = completion.choices[0]?.message?.content?.trim().toUpperCase() || 'SAFE';
    if (verdict.includes('UNSAFE')) {
      return { allowed: false, reason: 'Message rejected by AI moderation' };
    }
    return { allowed: true };
  } catch (err) {
    console.error('[AI] Moderation service error:', err);
    // Fail-safe: allow if not caught by deterministic filter
    return { allowed: true };
  }
}

export async function answerMatchQuestion(matchId: string, question: string): Promise<string> {
  const match = await Match.findById(matchId).lean();
  if (!match) return REFUSAL_MESSAGE;

  const balls = await Ball.find({
    matchId,
    seq: { $gt: match.inningsStartSeq || 0 },
    innings: match.currentInnings,
  })
    .sort({ seq: 1 })
    .lean();

  if (balls.length === 0) return REFUSAL_MESSAGE;

  const runRate = calculateRunRate(match.totalRuns, match.legalBalls);
  const oversStr = formatOvers(match.legalBalls);
  const reqRate = calculateRequiredRunRate(match.targetScore, match.totalRuns, match.legalBalls);
  const oversRemaining = formatOvers(Math.max(0, 120 - match.legalBalls));
  const sixesCount = balls.filter((b) => b.batterRuns === 6).length;
  const foursCount = balls.filter((b) => b.batterRuns === 4).length;
  const dotsCount = balls.filter((b) => b.isLegal && b.totalRuns === 0 && !b.isWicket).length;
  const extrasCount = balls.reduce((sum, b) => sum + (b.extras?.runs || 0), 0);

  const sortedBatters = [...(match.batters || [])].sort((a, b) => b.runs - a.runs || a.balls - b.balls);
  const topScorer = sortedBatters[0];

  const sortedBowlers = [...(match.bowlers || [])].sort(
    (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded
  );
  const topBowler = sortedBowlers[0];

  const lastOverNum = match.currentBall === 0 && match.currentOver > 0 ? match.currentOver - 1 : match.currentOver;
  const lastOverBalls = balls.filter((b) => b.over === lastOverNum);
  const lastOverRuns = lastOverBalls.reduce((sum, b) => sum + b.totalRuns, 0);
  const lastOverWickets = lastOverBalls.filter((b) => b.isWicket).length;

  // Compute best over in current innings
  const runsByOver = new Map<number, number>();
  for (const b of balls) {
    runsByOver.set(b.over, (runsByOver.get(b.over) || 0) + b.totalRuns);
  }
  let bestOver: { over: number; runs: number } | null = null;
  for (const [over, runs] of runsByOver.entries()) {
    if (!bestOver || runs > bestOver.runs) bestOver = { over, runs };
  }

  const facts = {
    match: `${match.team1} vs ${match.team2}`,
    status: match.status,
    innings: match.currentInnings,
    battingTeam: match.battingTeam,
    bowlingTeam: match.bowlingTeam,
    score: `${match.totalRuns}/${match.wickets}`,
    overs: oversStr,
    oversRemaining,
    currentRunRate: runRate,
    targetScore: match.targetScore,
    runsRequired: match.targetScore ? Math.max(0, match.targetScore - match.totalRuns) : null,
    requiredRunRate: reqRate,
    firstInningsScore: match.firstInningsScore || null,
    striker: match.striker,
    nonStriker: match.nonStriker,
    currentBowler: match.currentBowler,
    topScorer: topScorer ? `${topScorer.name} (${topScorer.runs} runs off ${topScorer.balls} balls)` : 'N/A',
    topBowler: topBowler
      ? `${topBowler.name} (${topBowler.wickets} wicket${topBowler.wickets !== 1 ? 's' : ''} for ${topBowler.runsConceded} runs)`
      : 'N/A',
    totalSixes: sixesCount,
    totalFours: foursCount,
    totalDots: dotsCount,
    totalExtras: extrasCount,
    lastOverSummary: `Over ${lastOverNum + 1}: ${lastOverRuns} runs, ${lastOverWickets} wicket(s) from ${lastOverBalls.length} deliveries`,
    highestScoringOver: bestOver ? `Over ${bestOver.over + 1} (${bestOver.runs} runs)` : 'N/A',
    batters: sortedBatters.slice(0, 6),
    bowlers: sortedBowlers.slice(0, 5),
  };

  const groq = getGroq();
  if (!groq) {
    // Deterministic grounded fallback — explicitly refuses unanswerable / out-of-scope questions
    const q = question.toLowerCase();

    const unanswerable = [
      'weather', 'rain', 'temperature', 'humidity', 'wind',
      'pitch', 'stadium', 'venue', 'crowd', 'attendance', 'umpire',
      'toss', 'coin', 'captain', 'coach', 'injury', 'salary',
      'world cup', 'career', 'average', 'century', 'historical', 'history',
      'capital of', 'president', 'movie', 'stock', 'bitcoin', 'will win', 'predict',
      'who wins', 'future', 'next ball', 'last match', 'yesterday', 'tomorrow',
      'speed', 'kmph', 'spin', 'swing', 'wagon wheel', 'hawk-eye', 'drs',
    ];
    if (unanswerable.some((kw) => q.includes(kw))) {
      return REFUSAL_MESSAGE;
    }

    if (q.includes('top scorer') || q.includes('most runs') || q.includes('highest scorer') || q.includes('leading scorer')) {
      return topScorer
        ? `${topScorer.name} is the top scorer with ${topScorer.runs} runs off ${topScorer.balls} balls (${topScorer.fours} fours, ${topScorer.sixes} sixes).`
        : REFUSAL_MESSAGE;
    }
    if (q.includes('striker') || q.includes('batting now') || q.includes('at the crease')) {
      return `${match.striker} is on strike with ${match.nonStriker} at the non-striker's end.`;
    }
    if (q.includes('run rate') || q.includes('crr') || q.includes('rrr')) {
      return `The current run rate is ${runRate}${reqRate !== null ? `, and the required run rate is ${reqRate}` : ''}.`;
    }
    if (q.includes('wicket')) {
      return `${match.wickets} wicket${match.wickets !== 1 ? 's' : ''} have fallen so far in innings ${match.currentInnings}. Top bowler: ${facts.topBowler}.`;
    }
    if (q.includes('bowler') || q.includes('bowling')) {
      return `${match.currentBowler} is the current bowler. Best figures so far: ${facts.topBowler}.`;
    }
    if (q.includes('six')) {
      return `${sixesCount} six${sixesCount !== 1 ? 'es' : ''} have been hit in the current innings.`;
    }
    if (q.includes('four') || q.includes('boundar')) {
      return `${foursCount} four${foursCount !== 1 ? 's' : ''} and ${sixesCount} six${sixesCount !== 1 ? 'es' : ''} have been hit in the current innings.`;
    }
    if (q.includes('dot')) {
      return `There have been ${dotsCount} dot balls in the current innings.`;
    }
    if (q.includes('extra') || q.includes('wide') || q.includes('no ball')) {
      return `${extrasCount} extra run${extrasCount !== 1 ? 's' : ''} have been conceded in the current innings.`;
    }
    if (q.includes('best over') || q.includes('highest over') || q.includes('biggest over')) {
      return bestOver
        ? `The highest-scoring over so far is Over ${bestOver.over + 1} with ${bestOver.runs} runs.`
        : REFUSAL_MESSAGE;
    }
    if (q.includes('last over')) {
      return facts.lastOverSummary;
    }
    if (q.includes('remaining') || q.includes('overs left')) {
      return `${oversRemaining} overs are remaining in this innings.`;
    }
    if (q.includes('required') || q.includes('target') || q.includes('need')) {
      return match.targetScore
        ? `${match.battingTeam} needs ${Math.max(0, match.targetScore - match.totalRuns)} more runs to win (target: ${match.targetScore}, RRR: ${reqRate}).`
        : `${match.battingTeam} is batting first in innings 1 (${match.totalRuns}/${match.wickets} in ${oversStr} overs).`;
    }
    if (q.includes('score') || q.includes('match') || q.includes('status') || q.includes('summary')) {
      return `${match.battingTeam} is ${match.totalRuns}/${match.wickets} in ${oversStr} overs (CRR: ${runRate}). Top scorer: ${facts.topScorer}.`;
    }

    return REFUSAL_MESSAGE;
  }

  try {
    const completion = await groq.chat.completions.create({
      model: env.aiModel,
      messages: [
        {
          role: 'system',
          content: `You are "Ask the Match", an AI cricket assistant.
STRICT RULES:
1. Answer ONLY using the verified JSON match facts provided below.
2. NEVER invent, guess, or extrapolate any numbers, player names, ball speeds, weather, venue, toss, or career statistics.
3. If the question cannot be answered directly from the provided facts, reply EXACTLY: "${REFUSAL_MESSAGE}"
4. Keep the answer concise (1-2 sentences).

VERIFIED MATCH FACTS:
${JSON.stringify(facts, null, 2)}`,
        },
        { role: 'user', content: question },
      ],
      temperature: 0.1,
      max_tokens: 120,
    });

    return completion.choices[0]?.message?.content?.trim() || REFUSAL_MESSAGE;
  } catch (err) {
    console.error('[AI] Ask the Match error:', err);
    return `${match.battingTeam} is ${match.totalRuns}/${match.wickets} in ${oversStr} overs (CRR: ${runRate}). Top scorer: ${facts.topScorer}.`;
  }
}

export interface InningsSummarySnapshot {
  innings: 1 | 2;
  battingTeam: string;
  bowlingTeam: string;
  totalRuns: number;
  wickets: number;
  legalBalls: number;
  batters: IBatterStat[];
  bowlers: IBowlerStat[];
  inningsStartSeq: number;
}

export function generateInningsSummaryAsync(
  matchId: string,
  snapshot: InningsSummarySnapshot
): void {
  setImmediate(async () => {
    try {
      const balls = await Ball.find({
        matchId,
        seq: { $gt: snapshot.inningsStartSeq },
        innings: snapshot.innings,
      })
        .sort({ seq: 1 })
        .lean();

      const oversStr = formatOvers(snapshot.legalBalls);
      const runRate = calculateRunRate(snapshot.totalRuns, snapshot.legalBalls);
      const sixes = balls.filter((b) => b.batterRuns === 6).length;
      const fours = balls.filter((b) => b.batterRuns === 4).length;

      const runsByOver = new Map<number, number>();
      for (const b of balls) {
        runsByOver.set(b.over, (runsByOver.get(b.over) || 0) + b.totalRuns);
      }
      let peakOver: { over: number; runs: number } | null = null;
      for (const [over, runs] of runsByOver.entries()) {
        if (!peakOver || runs > peakOver.runs) peakOver = { over, runs };
      }

      const sortedBatters = [...(snapshot.batters || [])].sort((a, b) => b.runs - a.runs);
      const sortedBowlers = [...(snapshot.bowlers || [])].sort(
        (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded
      );
      const bestBatter = sortedBatters[0];
      const bestBowler = sortedBowlers[0];

      const defaultHighlights: string[] = [
        bestBatter
          ? `Top Batting: ${bestBatter.name} scored ${bestBatter.runs} off ${bestBatter.balls} balls (${bestBatter.fours} fours, ${bestBatter.sixes} sixes).`
          : `${snapshot.battingTeam} posted ${snapshot.totalRuns}/${snapshot.wickets} in ${oversStr} overs.`,
        bestBowler
          ? `Top Bowling: ${bestBowler.name} finished with ${bestBowler.wickets}/${bestBowler.runsConceded}.`
          : `${snapshot.bowlingTeam} claimed ${snapshot.wickets} wicket(s).`,
        peakOver
          ? `Peak Over: Over ${peakOver.over + 1} yielded ${peakOver.runs} runs (${fours} fours, ${sixes} sixes total).`
          : `Run Rate: ${snapshot.battingTeam} scored at ${runRate} runs per over (${fours} fours, ${sixes} sixes).`,
      ];

      let summary = `Innings ${snapshot.innings} Complete: ${snapshot.battingTeam} finished at ${snapshot.totalRuns}/${snapshot.wickets} in ${oversStr} overs (RR: ${runRate}).`;
      let highlights = defaultHighlights;

      const groq = getGroq();
      if (groq) {
        try {
          const facts = {
            innings: snapshot.innings,
            battingTeam: snapshot.battingTeam,
            bowlingTeam: snapshot.bowlingTeam,
            score: `${snapshot.totalRuns}/${snapshot.wickets}`,
            overs: oversStr,
            runRate,
            fours,
            sixes,
            bestBatter: bestBatter || null,
            bestBowler: bestBowler || null,
            peakOver: peakOver ? { overNumber: peakOver.over + 1, runs: peakOver.runs } : null,
          };

          const completion = await groq.chat.completions.create({
            model: env.aiModel,
            messages: [
              {
                role: 'system',
                content:
                  'Return ONLY valid JSON: {"summary":"one concise sentence","highlights":["highlight 1","highlight 2","highlight 3"]}. Use ONLY the facts provided. Do NOT invent any numbers.',
              },
              { role: 'user', content: JSON.stringify(facts) },
            ],
            temperature: 0.3,
            max_tokens: 220,
          });

          const raw = completion.choices[0]?.message?.content?.trim() || '';
          const parsed = JSON.parse(raw) as { summary?: string; highlights?: string[] };
          if (parsed.summary) summary = parsed.summary;
          if (Array.isArray(parsed.highlights) && parsed.highlights.length === 3) {
            highlights = parsed.highlights.map(String);
          }
        } catch (err) {
          console.error('[AI] Innings summary LLM parse error, using grounded fallback:', err);
        }
      }

      const updateFields: Record<string, unknown> = {
        inningsSummary: summary,
        inningsHighlights: highlights,
      };
      if (snapshot.innings === 1) {
        updateFields.firstInningsSummary = summary;
      }

      await Match.findByIdAndUpdate(matchId, updateFields);
      broadcastMatchEvent(matchId, 'innings_summary', {
        matchId,
        innings: snapshot.innings,
        summary,
        highlights,
      });
    } catch (err) {
      console.error('[AI] Innings summary error:', err);
    }
  });
}
