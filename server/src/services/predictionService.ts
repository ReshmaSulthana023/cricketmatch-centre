import { Prediction, PredictionBucket } from '../models/Prediction';
import { Ball } from '../models/Ball';
import { broadcastMatchEvent } from '../sockets/hub';

export function getBucketForRuns(runs: number): PredictionBucket {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function calculatePredictionPoints(predicted: PredictionBucket, actualRuns: number): number {
  const actualBucket = getBucketForRuns(actualRuns);
  if (predicted === actualBucket) return 10;

  const order: PredictionBucket[] = ['0-5', '6-10', '11+'];
  const diff = Math.abs(order.indexOf(predicted) - order.indexOf(actualBucket));
  return diff === 1 ? 3 : 0;
}

export async function scoreOverPredictions(
  matchId: string,
  cycle: number,
  innings: 1 | 2,
  over: number,
  inningsStartSeq = 0
): Promise<void> {
  try {
    const pending = await Prediction.find({
      matchId,
      cycle,
      innings,
      over,
      status: 'pending',
    });

    if (pending.length === 0) return;

    const overBalls = await Ball.find({
      matchId,
      seq: { $gt: inningsStartSeq },
      innings,
      over,
    }).lean();
    const totalOverRuns = overBalls.reduce((sum, b) => sum + b.totalRuns, 0);

    for (const pred of pending) {
      const points = calculatePredictionPoints(pred.bucket, totalOverRuns);
      await Prediction.updateOne(
        { _id: pred._id, status: 'pending' },
        { $set: { points, status: 'scored' } }
      );
    }

    const leaderboard = await getMatchLeaderboard(matchId);
    broadcastMatchEvent(matchId, 'leaderboard', { matchId, leaderboard });
  } catch (err) {
    console.error('[Prediction] Error scoring over predictions:', err);
  }
}

export async function getMatchLeaderboard(matchId: string) {
  const rows = await Prediction.aggregate([
    { $match: { matchId } },
    {
      $group: {
        _id: '$userId',
        username: { $first: '$username' },
        totalPoints: { $sum: '$points' },
        totalPredictions: { $sum: 1 },
        correctPredictions: {
          $sum: { $cond: [{ $eq: ['$points', 10] }, 1, 0] },
        },
      },
    },
    { $sort: { totalPoints: -1, correctPredictions: -1, username: 1 } },
    { $limit: 50 },
  ]);

  let currentRank = 1;
  return rows.map((row, idx) => {
    if (idx > 0 && row.totalPoints < rows[idx - 1].totalPoints) {
      currentRank = idx + 1;
    }
    return {
      rank: currentRank,
      userId: String(row._id),
      username: row.username,
      totalPoints: row.totalPoints,
      correctPredictions: row.correctPredictions,
      totalPredictions: row.totalPredictions,
    };
  });
}
