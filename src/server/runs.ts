import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { pool } from "./db";

/*
 * Game runs, timed by the database clock: a run starts when the player opens
 * the game and ends at the exit's badge reader. Reloading the page resumes
 * the open run (the clock keeps going); one left open longer than
 * ABANDONED_AFTER is dropped and the next visit starts afresh.
 */

const ABANDONED_AFTER = "3 hours";

export const LEADERBOARD_TAG = "leaderboard";

/**
 * The player's open run, or a new one. `created` tells a fresh start (the
 * progress proofs of an older run must then be cleared). A partial unique
 * index allows one open run per player, so a double start keeps one.
 */
/**
 * Elapsed time of the player's open run, or null when there is none (an
 * abandoned one is dropped first). Does not start a run.
 */
export async function resumeRun(userId: string): Promise<number | null> {
  await pool.query(
    `DELETE FROM game_run
      WHERE user_id = $1 AND finished_at IS NULL
        AND started_at < now() - $2::interval`,
    [userId, ABANDONED_AFTER],
  );
  const open = await pool.query<{ elapsed_ms: number }>(
    `SELECT (extract(epoch FROM now() - started_at) * 1000)::int AS elapsed_ms
       FROM game_run WHERE user_id = $1 AND finished_at IS NULL`,
    [userId],
  );
  return open.rows[0]?.elapsed_ms ?? null;
}

export async function startOrResumeRun(
  userId: string,
): Promise<{ elapsedMs: number; created: boolean }> {
  await pool.query(
    `DELETE FROM game_run
      WHERE user_id = $1 AND finished_at IS NULL
        AND started_at < now() - $2::interval`,
    [userId, ABANDONED_AFTER],
  );
  const inserted = await pool.query<{ elapsed_ms: number }>(
    `INSERT INTO game_run (user_id) VALUES ($1)
     ON CONFLICT (user_id) WHERE finished_at IS NULL DO NOTHING
     RETURNING 0 AS elapsed_ms`,
    [userId],
  );
  if (inserted.rows[0]) return { elapsedMs: 0, created: true };
  const open = await pool.query<{ elapsed_ms: number }>(
    `SELECT (extract(epoch FROM now() - started_at) * 1000)::int AS elapsed_ms
       FROM game_run WHERE user_id = $1 AND finished_at IS NULL`,
    [userId],
  );
  return { elapsedMs: open.rows[0]?.elapsed_ms ?? 0, created: false };
}

/**
 * Stops the player's open run and returns its time, or null when there is
 * none, or when the safe was opened before this run began (an old proof).
 */
export async function finishRun(
  userId: string,
  safeOpenedAt: number,
): Promise<number | null> {
  const { rows } = await pool.query<{ duration_ms: number }>(
    `UPDATE game_run
        SET finished_at = now(),
            duration_ms = (extract(epoch FROM now() - started_at) * 1000)::int
      WHERE user_id = $1 AND finished_at IS NULL
        AND started_at <= to_timestamp($2 / 1000.0)
      RETURNING duration_ms`,
    [userId, safeOpenedAt],
  );
  return rows[0]?.duration_ms ?? null;
}

export type LeaderboardRow = { userId: string; name: string; ms: number };

export type Leaderboard = {
  /** Best time of each player, fastest first (top 10) */
  rows: LeaderboardRow[];
  /** Players who started at least one run */
  players: number;
  /** Players who got out at least once */
  escaped: number;
};

/**
 * Cached for everyone (title and end screens), refreshed as soon as a run
 * ends (updateTag in the exit's server action).
 */
export async function getLeaderboard(): Promise<Leaderboard> {
  "use cache";
  cacheTag(LEADERBOARD_TAG);
  cacheLife("hours");
  const [best, counts] = await Promise.all([
    pool.query<{ user_id: string; name: string; ms: number }>(
      `SELECT b.user_id, u.name, b.ms
         FROM (SELECT DISTINCT ON (user_id) user_id, duration_ms AS ms, finished_at
                 FROM game_run WHERE finished_at IS NOT NULL
                ORDER BY user_id, duration_ms, finished_at) b
         JOIN "user" u ON u.id = b.user_id
        ORDER BY b.ms, b.finished_at
        LIMIT 10`,
    ),
    pool.query<{ players: number; escaped: number }>(
      `SELECT count(DISTINCT user_id)::int AS players,
              (count(DISTINCT user_id) FILTER (WHERE finished_at IS NOT NULL))::int AS escaped
         FROM game_run`,
    ),
  ]);
  return {
    rows: best.rows.map((r) => ({ userId: r.user_id, name: r.name, ms: r.ms })),
    players: counts.rows[0]?.players ?? 0,
    escaped: counts.rows[0]?.escaped ?? 0,
  };
}

export type PlayerResult = {
  /** Time of the player's last finished run */
  lastMs: number;
  bestMs: number;
  /** Rank of the player's best time among all players' best times */
  rank: number;
  escaped: number;
};

/** The player's latest result, for the end screen; null before any exit. */
export async function getPlayerResult(
  userId: string,
): Promise<PlayerResult | null> {
  const { rows } = await pool.query<{
    last_ms: number | null;
    best_ms: number | null;
    rank: number;
    escaped: number;
  }>(
    `WITH best AS (
       SELECT user_id, min(duration_ms) AS ms
         FROM game_run WHERE finished_at IS NOT NULL GROUP BY user_id)
     SELECT
       (SELECT duration_ms FROM game_run
         WHERE user_id = $1 AND finished_at IS NOT NULL
         ORDER BY finished_at DESC LIMIT 1) AS last_ms,
       (SELECT ms FROM best WHERE user_id = $1) AS best_ms,
       ((SELECT count(*) FROM best
          WHERE ms < (SELECT ms FROM best WHERE user_id = $1)) + 1)::int AS rank,
       (SELECT count(*) FROM best)::int AS escaped`,
    [userId],
  );
  const row = rows[0];
  if (!row || row.last_ms === null || row.best_ms === null) return null;
  return {
    lastMs: row.last_ms,
    bestMs: row.best_ms,
    rank: row.rank,
    escaped: row.escaped,
  };
}

/** Hints already given in the player's open run (none without a run). */
export async function runHints(userId: string): Promise<string[]> {
  const { rows } = await pool.query<{ hints: string[] }>(
    `SELECT hints FROM game_run WHERE user_id = $1 AND finished_at IS NULL`,
    [userId],
  );
  return rows[0]?.hints ?? [];
}

/**
 * Gives a hint in the open run: once per hint, `max` per run. The check and
 * the append are one statement, so two quick clicks cannot pass the limit.
 * Returns the hints of the run after it, or null when refused.
 */
export async function addRunHint(
  userId: string,
  hint: string,
  max: number,
): Promise<string[] | null> {
  const { rows } = await pool.query<{ hints: string[] }>(
    `UPDATE game_run SET hints = array_append(hints, $2)
      WHERE user_id = $1 AND finished_at IS NULL
        AND cardinality(hints) < $3 AND NOT ($2 = ANY(hints))
      RETURNING hints`,
    [userId, hint, max],
  );
  return rows[0]?.hints ?? null;
}
