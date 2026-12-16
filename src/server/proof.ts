import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { io } from "next/cache";
import { cookies } from "next/headers";

/*
 * Server-issued proofs of progress, in signed httpOnly cookies: "coffre"
 * when the safe's code was accepted, "sortie" when the badge reader let the
 * player out. The end screen (/fin) only opens with "sortie", so typing its
 * URL is not enough. Never trust a client flag for this.
 */

export type Proof = "coffre" | "sortie";

const MAX_AGE = 60 * 60 * 12; // seconds: one evening of play

/**
 * Signing key: GAME_SECRET if set, otherwise derived from the puzzle secrets
 * (already private env vars), so nothing more to configure.
 */
function key(): string {
  const env = process.env;
  if (env.GAME_SECRET) return env.GAME_SECRET;
  return createHash("sha256")
    .update(
      `escape-game:${env.CLUE_DIGITS ?? ""}:${env.CODE_ORDER ?? ""}:${env.PUZZLE_ANSWERS ?? ""}`,
    )
    .digest("hex");
}

function sign(payload: string): string {
  return createHmac("sha256", key()).update(payload).digest("base64url");
}

const cookieName = (proof: Proof) => `eg-${proof}`;

/** Sets the proof. Only from a server action (cookies are written there). */
export async function grantProof(proof: Proof): Promise<void> {
  const payload = `${proof}.${Date.now()}`;
  (await cookies()).set(cookieName(proof), `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

/** When the valid proof was issued (ms), or null without a valid one. */
export async function proofIssuedAt(proof: Proof): Promise<number | null> {
  const value = (await cookies()).get(cookieName(proof))?.value;
  if (!value) return null;
  const [name, issued, signature] = value.split(".");
  if (name !== proof || !issued || !signature) return null;
  const expected = Buffer.from(sign(`${name}.${issued}`));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    return null;
  }
  await io(); // the current time: per request, never in a prerender
  const age = (Date.now() - Number(issued)) / 1000;
  return age >= 0 && age < MAX_AGE ? Number(issued) : null;
}

export async function hasProof(proof: Proof): Promise<boolean> {
  return (await proofIssuedAt(proof)) !== null;
}

/** A new run starts: the proofs of the previous one no longer count. */
export async function clearProofs(): Promise<void> {
  const jar = await cookies();
  for (const proof of ["coffre", "sortie"] as const) {
    jar.delete(cookieName(proof));
  }
}
