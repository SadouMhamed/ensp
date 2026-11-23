// Server code only (imported by src/lib/auth.ts, which `npm run db:seed` also loads,
// so no `import "server-only"` here: it would break the seed script).
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimit } from "@/db/schema";

/** On in production. To test locally, add AUTH_RATE_LIMIT=true to .env. */
export const rateLimitEnabled =
  process.env.NODE_ENV === "production" ||
  process.env.AUTH_RATE_LIMIT === "true";

export type RateLimitResult =
  | { allowed: true }
  | { allowed: false; retryAfter: number }; // seconds to wait

/**
 * Rate limit for our own server code (Server Actions). Better Auth's rateLimit
 * only checks requests that come from the browser to /api/auth/*; calls to
 * auth.api.* from the server skip it, so actions use this instead.
 *
 * Counts requests per `key` in a fixed window, in the same rate_limit table as
 * Better Auth. One SQL statement does "read + add 1", so two requests at the
 * same moment can't both slip through.
 */
export async function consumeRateLimit(
  key: string,
  { window, max }: { window: number; max: number },
): Promise<RateLimitResult> {
  if (!rateLimitEnabled) return { allowed: true };

  const now = Date.now();
  const windowStart = now - window * 1000;
  // Existing row older than the window → start a new window at 1.
  const expired = sql`${rateLimit.lastRequest} <= ${windowStart}`;

  const [row] = await db
    .insert(rateLimit)
    .values({ id: crypto.randomUUID(), key, count: 1, lastRequest: now })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`case when ${expired} then 1 else ${rateLimit.count} + 1 end`,
        // here `lastRequest` = when the current window started
        lastRequest: sql`case when ${expired} then ${now} else ${rateLimit.lastRequest} end`,
      },
    })
    .returning({ count: rateLimit.count, lastRequest: rateLimit.lastRequest });

  if (row.count <= max) return { allowed: true };
  return {
    allowed: false,
    retryAfter: Math.max(1, Math.ceil((row.lastRequest + window * 1000 - now) / 1000)),
  };
}

/** "Try again in 42 seconds" / "in 3 minutes". */
export function retryAfterText(seconds: number) {
  return seconds < 90
    ? `${seconds} second${seconds === 1 ? "" : "s"}`
    : `${Math.ceil(seconds / 60)} minutes`;
}
