import "server-only";
import type { z } from "zod";

/**
 * Reads an environment variable holding JSON, validated by `schema`, once.
 * Puzzle data of a public repo lives there: set in Vercel, and in an
 * uncommitted `.env.local` in development. Missing or invalid → `fallback`.
 */
export function envJson<T>(name: string, schema: z.ZodType<T>, fallback: T) {
  let cache: T | null = null;
  return (): T => {
    if (cache) return cache;
    const raw = process.env[name];
    if (!raw) return fallback;
    try {
      cache = schema.parse(JSON.parse(raw));
    } catch {
      console.error(`${name} : JSON invalide`);
      cache = fallback;
    }
    return cache;
  };
}
