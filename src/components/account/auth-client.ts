import { createAuthClient } from "better-auth/client";

/** Calls /api/auth (Better Auth), where sign-in attempts are rate limited. */
export const authClient = createAuthClient();
