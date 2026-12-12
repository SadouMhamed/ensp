"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api, refreshCsrfToken } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import type { CurrentUser, PostSummary } from "@/lib/api/types";

type Line = { label: string; result: unknown };

function describe(error: unknown) {
  return error instanceof ApiError
    ? { status: error.status, detail: error.detail ?? error.message, fieldErrors: error.fieldErrors }
    : String(error);
}

/** Buttons that call the Java API through the /api proxy (LOCAL ONLY page). */
export function BrowserChecks() {
  const [lines, setLines] = useState<Line[]>([]);

  async function run(label: string, call: () => Promise<unknown>) {
    let result: unknown;
    try {
      result = (await call()) ?? "OK (no content)";
    } catch (error) {
      result = describe(error);
    }
    setLines((prev) => [...prev, { label, result }]);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          onClick={() =>
            run("GET /api/posts/latest?limit=3", async () =>
              (await api<PostSummary[]>("/api/posts/latest?limit=3")).map((p) => p.title),
            )
          }
        >
          Latest posts
        </Button>
        <Button
          variant="outline"
          onClick={() => run("GET /api/auth/me", () => api<CurrentUser>("/api/auth/me"))}
        >
          Who am I?
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            run("GET /api/auth/csrf (new XSRF-TOKEN cookie)", async () => {
              const token = await refreshCsrfToken();
              return `XSRF-TOKEN cookie received (${token.slice(0, 8)}…)`;
            })
          }
        >
          New CSRF token
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            run("POST /api/auth/login (fake account, with X-XSRF-TOKEN)", () =>
              api("/api/auth/login", {
                method: "POST",
                body: { email: "nobody@example.invalid", password: "not-a-real-password" },
              }),
            )
          }
        >
          Login with a fake account
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            run("POST /api/auth/login (bad e-mail → field error)", () =>
              api("/api/auth/login", { method: "POST", body: { email: "x", password: "" } }),
            )
          }
        >
          Login with a bad form
        </Button>
      </div>
      <pre data-testid="browser-checks" className="overflow-auto rounded bg-muted p-3">
        {lines.length
          ? lines.map((l) => `${l.label}\n→ ${JSON.stringify(l.result, null, 2)}`).join("\n\n")
          : "Click a button."}
      </pre>
    </div>
  );
}
