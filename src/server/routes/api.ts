import { Hono } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import type {
  ErrorResponse,
  InitResponse,
  LeaderboardEntry,
  SubmitRequest,
  SubmitResponse,
} from '../../shared/api';
import { createPuzzle, formatShare, scorePath } from '../../shared/game';

export const api = new Hono();

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function dateKeyOffset(offset: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function playerKey(username: string): string {
  return context.userId
    ? `u:${context.userId}`
    : context.loid
      ? `l:${context.loid}`
      : `n:${username}`;
}

function scoresKey(dayKey: string): string {
  return `signal-garden:scores:${dayKey}`;
}

function claimsKey(dayKey: string): string {
  return `signal-garden:claims:${dayKey}`;
}

async function getStreak(key: string): Promise<number> {
  let run = 0;
  for (let offset = -1; offset >= -14; offset -= 1) {
    const claim = await redis.hGet(claimsKey(dateKeyOffset(offset)), key);
    if (!claim) break;
    run += 1;
  }
  return run;
}

async function getLeaderboard(
  dayKey: string,
  currentKey: string,
  limit = 5
): Promise<{ entries: LeaderboardEntry[]; playerCount: number }> {
  const [scores, playerCount] = await Promise.all([
    redis.zRange(scoresKey(dayKey), 0, limit - 1, {
      by: 'rank',
      reverse: true,
    }),
    redis.zCard(scoresKey(dayKey)),
  ]);

  return {
    playerCount,
    entries: scores.map((entry, index) => ({
      rank: index + 1,
      username:
        entry.member.startsWith('u:') || entry.member.startsWith('l:')
          ? 'A gardener'
          : entry.member,
      score: entry.score,
      isCurrentUser: entry.member === currentKey,
    })),
  };
}

api.get('/init', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'This garden needs a Reddit post context.' },
      400
    );
  }

  try {
    const dayKey = todayKey();
    const username = (await reddit.getCurrentUsername()) ?? 'gardener';
    const key = playerKey(username);
    const puzzle = createPuzzle(dayKey);
    const [rawScore, leaderboard, streak] = await Promise.all([
      redis.zScore(scoresKey(dayKey), key),
      getLeaderboard(dayKey, key),
      getStreak(key),
    ]);

    return c.json<InitResponse>({
      type: 'init',
      postId,
      username,
      puzzle,
      personalBest:
        rawScore === undefined
          ? undefined
          : { score: rawScore, dewCollected: 0, steps: [] },
      leaderboard: leaderboard.entries,
      playerCount: leaderboard.playerCount,
      streak,
    });
  } catch (error) {
    console.error('Signal Garden initialization failed', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'The garden could not open. Try again.' },
      500
    );
  }
});

api.post('/submit', async (c) => {
  try {
    const body = await c.req.json<SubmitRequest>();
    const dayKey = todayKey();
    if (body.dayKey !== dayKey) {
      return c.json<ErrorResponse>(
        {
          status: 'error',
          message: "The garden has changed. Reload for today's route.",
        },
        409
      );
    }

    const puzzle = createPuzzle(dayKey);
    const result = scorePath(puzzle, body.path);
    const username = (await reddit.getCurrentUsername()) ?? 'gardener';
    const key = playerKey(username);
    const claimed = await redis.hSetNX(claimsKey(dayKey), key, '1');

    if (claimed === 0) {
      const existing = await redis.zScore(scoresKey(dayKey), key);
      return c.json<ErrorResponse>(
        {
          status: 'error',
          message: `Today's route is already planted${
            existing === undefined ? '' : ` at ${existing} points`
          }. Return tomorrow for a new garden.`,
        },
        409
      );
    }

    await redis.zAdd(scoresKey(dayKey), {
      member: key,
      score: result.score,
    });
    const [playerCount, playerRank, streak] = await Promise.all([
      redis.zCard(scoresKey(dayKey)),
      redis.zRank(scoresKey(dayKey), key),
      getStreak(key),
    ]);

    const rank =
      playerRank === undefined ? playerCount : playerCount - playerRank;
    if (context.postId && result.score >= puzzle.optimalScore) {
      try {
        await reddit.submitComment({
          id: context.postId,
          text: `u/${username} found a perfect Signal Garden route: ${result.score} points. 🌱\n\n${formatShare(
            puzzle,
            result,
            username
          )}`,
        });
      } catch (error) {
        console.warn('Could not share perfect route as a comment', error);
      }
    }

    return c.json<SubmitResponse>({
      type: 'submitted',
      result,
      rank,
      playerCount,
      personalBest: result.score,
      streak: streak + 1,
    });
  } catch (error) {
    console.error('Signal Garden submission failed', error);
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'The route could not be planted.',
      },
      400
    );
  }
});
