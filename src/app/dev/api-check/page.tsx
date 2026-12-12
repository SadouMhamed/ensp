import { Suspense } from "react";
import { notFound } from "next/navigation";
import { apiFetch, getApiUser } from "@/lib/api/server";
import { errorMessage } from "@/lib/api/errors";
import type { PostSummary } from "@/lib/api/types";
import { BrowserChecks } from "./browser-checks";

/**
 * LOCAL ONLY (404 in production): checks tasks 31 + 32.
 *   http://localhost:3000/dev/api-check
 * Server part: Next.js server → Java API directly (src/lib/api/server.ts), visitor's cookie forwarded.
 * Browser part: browser → Next.js /api/... → Java API (proxy of next.config.ts + src/lib/api/client.ts).
 * Delete this page when Phase 4 is finished.
 */
export default function ApiCheckPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="mx-auto w-full max-w-3xl space-y-8 p-8 font-mono text-sm">
      <h1 className="text-xl font-semibold">API check (tasks 31 + 32)</h1>
      <section className="space-y-2">
        <h2 className="font-semibold">1. Server → Java API (src/lib/api/server.ts)</h2>
        <Suspense fallback={<p>Loading…</p>}>
          <ServerChecks />
        </Suspense>
      </section>
      <section className="space-y-2">
        <h2 className="font-semibold">2. Browser → Next.js /api → Java API (src/lib/api/client.ts)</h2>
        <BrowserChecks />
      </section>
    </main>
  );
}

async function ServerChecks() {
  const [me, latest] = await Promise.all([
    getApiUser().catch((error: unknown) => errorMessage(error)),
    apiFetch<PostSummary[]>("/api/posts/latest?limit=3", { auth: false }).catch(
      (error: unknown) => errorMessage(error),
    ),
  ]);
  return (
    <pre data-testid="server-checks" className="overflow-auto rounded bg-muted p-3">
      {JSON.stringify(
        {
          "GET /api/auth/me (SESSION cookie forwarded)":
            me === null ? "401 → not signed in (null)" : me,
          "GET /api/posts/latest?limit=3 (public)":
            typeof latest === "string" ? latest : latest.map((p) => p.title),
        },
        null,
        2,
      )}
    </pre>
  );
}
