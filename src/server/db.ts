import "server-only";
import { Pool } from "@neondatabase/serverless";
import { attachDatabasePool } from "@vercel/functions";

/**
 * Postgres (Neon, Vercel Marketplace), shared by accounts and game runs.
 * Neon's driver speaks the pg protocol over a WebSocket (port 443): it also
 * works where outgoing port 5432 is blocked (school or home networks).
 * One pool per function instance: concurrent requests reuse it, and idle
 * connections close before the instance suspends. Nothing connects before
 * the first query, so building without DATABASE_URL is fine.
 */
export const pool = new Pool({ connectionString: process.env.DATABASE_URL });
attachDatabasePool(pool);
