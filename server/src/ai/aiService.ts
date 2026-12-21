import Groq from 'groq-sdk';
import { env } from '../config/env';
import { Commentary } from '../models/Commentary';
import { Match } from '../models/Match';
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
        const prompt = `Write exactly ONE short, exciting cricket commentary sentence (max 20 words) for this delivery. Do NOT invent any statistics or player history.
Over: ${ctx.over}.${ctx.ball}
Batter: ${ctx.batter}
Bowler: ${ctx.bowler}
Runs: ${ctx.runs}
Wicket: ${ctx.wicket ? `Yes (${ctx.wicketType || 'out'})` : 'No'}
Extra: ${ctx.extraType || 'None'}`;

        const completion = await groq.chat.completions.create({
          model: env.aiModel,
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.7,
          max_tokens: 60,
        });
        text = completion.choices[0]?.message?.content?.trim() || '';
      } else {
        // Deterministic fallback when GROQ_API_KEY is not configured
        if (ctx.wicket) {
          text = `WICKET! ${ctx.bowler} strikes! ${ctx.batter} is ${ctx.wicketType || 'out'} in over ${ctx.over}.${ctx.ball}!`;
        } else if (ctx.runs === 6) {
          text = `MASSIVE SIX! ${ctx.batter} launches ${ctx.bowler} into the stands!`;
        } else if (ctx.runs === 4) {
          text = `FOUR! Crisp boundary by ${ctx.batter} off ${ctx.bowler}.`;
        } else if (ctx.extraType) {
          text = `${ctx.extraType.toUpperCase()}! ${ctx.runs} extra run(s) added to the total.`;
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

const BLOCKED_TERMS = [
  'fuck', 'shit', 'bitch', 'asshole', 'bastard', 'idiot', 'moron',
  'kill yourself', 'kys', 'hate', 'slur', 'die', 'threat',
];

export async function moderateChatMessage(text: string): Promise<{ allowed: boolean; reason?: string }> {
  const lower = text.toLowerCase();
  for (const term of BLOCKED_TERMS) {
    if (lower.includes(term)) {
      return { allowed: false, reason: 'Inappropriate or abusive language detected' };
    }
  }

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
            'You are a strict chat moderator for a live sports app. Reply with ONLY "SAFE" or "UNSAFE". Mark UNSAFE if the message contains abusive language, harassment, hate speech, threats, or explicitly harmful content.',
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
  if (!match) {
    return "I don't have enough match data to answer that question accurately.";
  }

  const balls = await Ball.find({ matchId }).sort({ seq: -1 }).limit(120).lean();
  if (balls.length === 0) {
    return "I don't have enough match data to answer that question accurately.";
  }

  const runRate = calculateRunRate(match.totalRuns, match.legalBalls);
  const oversStr = formatOvers(match.legalBalls);
  const reqRate = calculateRequiredRunRate(match.targetScore, match.totalRuns, match.legalBalls);
  const oversRemaining = formatOvers(Math.max(0, 120 - match.legalBalls));
  const sixesCount = balls.filter((b) => b.batterRuns === 6).length;
  const foursCount = balls.filter((b) => b.batterRuns === 4).length;

  const sortedBatters = [...(match.batters || [])].sort((a, b) => b.runs - a.runs);
  const topScorer = sortedBatters[0];

  const sortedBowlers = [...(match.bowlers || [])].sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded);
  const topBowler = sortedBowlers[0];

  const lastOverNum = match.currentBall === 0 && match.currentOver > 0 ? match.currentOver - 1 : match.currentOver;
  const lastOverBalls = balls.filter((b) => b.innings === match.currentInnings && b.over === lastOverNum);
  const lastOverRuns = lastOverBalls.reduce((sum, b) => sum + b.totalRuns, 0);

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
    striker: match.striker,
    nonStriker: match.nonStriker,
    currentBowler: match.currentBowler,
    topScorer: topScorer ? `${topScorer.name} (${topScorer.runs} runs off ${topScorer.balls} balls)` : 'N/A',
    topBowler: topBowler ? `${topBowler.name} (${topBowler.wickets} wickets for ${topBowler.runsConceded} runs)` : 'N/A',
    totalSixes: sixesCount,
    totalFours: foursCount,
    lastOverSummary: `Over ${lastOverNum}: ${lastOverRuns} runs from ${lastOverBalls.length} deliveries`,
    batters: sortedBatters.slice(0, 5),
  };

  const groq = getGroq();
  if (!groq) {
    // Deterministic grounded fallback
    const q = question.toLowerCase();
    if (q.includes('top scorer') || q.includes('most runs')) {
      return topScorer
        ? `${topScorer.name} is currently the top scorer with ${topScorer.runs} runs off ${topScorer.balls} balls.`
        : "I don't have enough match data to answer that question accurately.";
    }
    if (q.includes('run rate')) {
      return `The current run rate is ${runRate}${reqRate !== null ? `, and the required run rate is ${reqRate}` : ''}.`;
    }
    if (q.includes('wicket')) {
      return `${match.wickets} wickets have fallen so far. Top bowler: ${facts.topBowler}.`;
    }
    if (q.includes('bowler')) {
      return `${match.currentBowler} is the current bowler. Top wicket-taker: ${facts.topBowler}.`;
    }
    if (q.includes('six')) {
      return `${sixesCount} sixes have been hit so far in the recorded deliveries.`;
    }
    if (q.includes('last over')) {
      return facts.lastOverSummary;
    }
    if (q.includes('remaining') || q.includes('overs left')) {
      return `${oversRemaining} overs are remaining in this innings.`;
    }
    if (q.includes('required') || q.includes('target') || q.includes('win')) {
      return match.targetScore
        ? `${match.battingTeam} needs ${Math.max(0, match.targetScore - match.totalRuns)} more runs to win (Target: ${match.targetScore}).`
        : `${match.battingTeam} is batting first in innings 1 (${match.totalRuns}/${match.wickets} in ${oversStr} overs).`;
    }
    return `${match.battingTeam} is ${match.totalRuns}/${match.wickets} in ${oversStr} overs (CRR: ${runRate}). Top scorer: ${facts.topScorer}.`;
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
2. NEVER invent, guess, or extrapolate any numbers, player names, or statistics.
3. If the question cannot be answered from the provided facts, reply EXACTLY: "I don't have enough match data to answer that question accurately."
4. If the question is unrelated to this cricket match, politely explain that you only answer questions about the current match.
5. Keep the answer concise (1-2 sentences).

VERIFIED MATCH FACTS:
${JSON.stringify(facts, null, 2)}`,
        },
        { role: 'user', content: question },
      ],
      temperature: 0.1,
      max_tokens: 120,
    });

    return (
      completion.choices[0]?.message?.content?.trim() ||
      "I don't have enough match data to answer that question accurately."
    );
  } catch (err) {
    console.error('[AI] Ask the Match error:', err);
    return `${match.battingTeam} is ${match.totalRuns}/${match.wickets} in ${oversStr} overs (CRR: ${runRate}). Top scorer: ${facts.topScorer}.`;
  }
}

export function generateInningsSummaryAsync(matchId: string, innings: 1 | 2): void {
  setImmediate(async () => {
    try {
      const match = await Match.findById(matchId).lean();
      if (!match) return;

      const sortedBatters = [...(match.batters || [])].sort((a, b) => b.runs - a.runs);
      const sortedBowlers = [...(match.bowlers || [])].sort((a, b) => b.wickets - a.wickets);
      const bestBatter = sortedBatters[0];
      const bestBowler = sortedBowlers[0];

      const summary = `Innings ${innings} Summary: ${match.battingTeam} finished at ${match.totalRuns}/${match.wickets}. Best batting: ${bestBatter ? `${bestBatter.name} (${bestBatter.runs} off ${bestBatter.balls})` : 'N/A'}. Best bowling: ${bestBowler ? `${bestBowler.name} (${bestBowler.wickets}/${bestBowler.runsConceded})` : 'N/A'}.`;

      await Match.findByIdAndUpdate(matchId, { inningsSummary: summary });
      broadcastMatchEvent(matchId, 'innings_summary', { matchId, innings, summary });
    } catch (err) {
      console.error('[AI] Innings summary error:', err);
    }
  });
}
