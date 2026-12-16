import "server-only";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { authOptions } from "./auth-options";
import { pool } from "./db";

export const auth = betterAuth({
  ...authOptions(pool),
  plugins: [nextCookies()], // last: sets cookies from server actions
});

export type Player = { id: string; name: string };

/** The signed-in player, or null. Reads the request: dynamic. */
export async function currentPlayer(): Promise<Player | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  return { id: session.user.id, name: session.user.name };
}
