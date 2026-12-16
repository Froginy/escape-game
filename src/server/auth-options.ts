import type { Pool } from "@neondatabase/serverless";
import { APIError, type BetterAuthOptions } from "better-auth";

/** Longest team name shown on the leaderboard. */
export const MAX_NAME_LENGTH = 24;

/**
 * Accounts (Better Auth, e-mail + password, stored in our own Postgres).
 * Shared by the app (src/server/auth.ts) and `bun run db:migrate`, which
 * creates the tables from the same options, hence no "server-only" here.
 */
export function authOptions(pool: Pool) {
  return {
    database: pool,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30, // a month: students come back to play
      // Signed cookie cache: most session reads skip the database.
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    // Shared between function instances (the default memory store is not).
    rateLimit: { storage: "database" },
    telemetry: { enabled: false },
    databaseHooks: {
      user: {
        create: {
          // The name is the team shown to everyone on the leaderboard.
          before: async (user) => {
            const name = user.name.replace(/\s+/g, " ").trim();
            if (!name || name.length > MAX_NAME_LENGTH) {
              throw new APIError("BAD_REQUEST", {
                message: `Nom d'équipe : 1 à ${MAX_NAME_LENGTH} caractères.`,
              });
            }
            return { data: { ...user, name } };
          },
        },
      },
    },
  } satisfies BetterAuthOptions;
}
