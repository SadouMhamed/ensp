import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { SECTION_KEYS } from "@/lib/validations/sections";

/**
 * Task 34: POST /internal/revalidate: the Java API calls this after each save so the website
 * shows the change right away (API contract, "8. Santé et côté Next.js").
 *
 * - Header X-Revalidate-Secret: must equal REVALIDATE_SECRET (same value on the API).
 * - Body { "tags": ["section:home_hero", "posts", "post:my-article", …] }
 * - 204 done · 400 bad body or unknown tag · 401 wrong secret · 503 secret not set here
 *
 * Not under /api, so it is never forwarded to Java (next.config.ts) and the dashboard
 * proxy does not check it (src/proxy.ts only watches /dashboard).
 */

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SECTION_TAGS = new Set<string>(SECTION_KEYS.map((key) => `section:${key}`));
const MAX_TAGS = 20;

function isKnownTag(tag: unknown): tag is string {
  if (typeof tag !== "string" || tag.length > 256) return false;
  if (tag === "posts" || SECTION_TAGS.has(tag)) return true;
  return tag.startsWith("post:") && SLUG.test(tag.slice("post:".length));
}

/** Compares in constant time, so the answer time does not leak the secret. */
function sameSecret(given: string | null, expected: string): boolean {
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET?.trim();
  if (!secret) {
    return Response.json({ error: "Revalidation is not configured." }, { status: 503 });
  }
  if (!sameSecret(request.headers.get("x-revalidate-secret"), secret)) {
    return Response.json({ error: "Invalid secret." }, { status: 401 });
  }

  let tags: unknown;
  try {
    tags = ((await request.json()) as { tags?: unknown })?.tags;
  } catch {
    return Response.json({ error: "Expected JSON { tags: [...] }." }, { status: 400 });
  }
  if (!Array.isArray(tags) || tags.length === 0 || tags.length > MAX_TAGS) {
    return Response.json({ error: `Send 1 to ${MAX_TAGS} tags.` }, { status: 400 });
  }
  const unknown = tags.filter((tag) => !isKnownTag(tag));
  if (unknown.length > 0) {
    return Response.json({ error: "Unknown tag.", tags: unknown }, { status: 400 });
  }

  // Called from another service (not a Server Action): expire now, so the next visitor
  // gets the new content instead of the old one (Next.js docs, revalidateTag).
  for (const tag of new Set(tags as string[])) revalidateTag(tag, { expire: 0 });
  return new Response(null, { status: 204 });
}
