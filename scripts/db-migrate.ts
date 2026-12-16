/**
 * Creates or updates the database tables: accounts (Better Auth, from the
 * same options as the app) and game runs. Safe to run again.
 *
 *   bun run db:migrate        (reads DATABASE_URL[_UNPOOLED] from .env.local)
 */

import { Pool } from "@neondatabase/serverless";
import { getMigrations } from "better-auth/db/migration";
import { authOptions } from "../src/server/auth-options";

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL manquant (vercel env pull, voir README).");
  process.exit(1);
}
const pool = new Pool({ connectionString: url });

const { toBeCreated, toBeAdded, runMigrations } = await getMigrations(
  authOptions(pool),
);
for (const t of toBeCreated) console.log(`+ table ${t.table}`);
for (const t of toBeAdded)
  console.log(`+ ${t.table}: ${Object.keys(t.fields).join(", ")}`);
await runMigrations();

// One row per game started; duration set at the exit. One open run per player.
await pool.query(`
  CREATE TABLE IF NOT EXISTS game_run (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    started_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz,
    duration_ms integer CHECK (duration_ms >= 0),
    CHECK ((finished_at IS NULL) = (duration_ms IS NULL))
  );
  -- Hints given during the run (hint button, MAX_HINTS per run)
  ALTER TABLE game_run ADD COLUMN IF NOT EXISTS hints text[] NOT NULL DEFAULT '{}';
  CREATE UNIQUE INDEX IF NOT EXISTS game_run_one_open
    ON game_run (user_id) WHERE finished_at IS NULL;
  CREATE INDEX IF NOT EXISTS game_run_finished
    ON game_run (user_id, duration_ms) WHERE finished_at IS NOT NULL;
`);
console.log("game_run : ok");
await pool.end();
