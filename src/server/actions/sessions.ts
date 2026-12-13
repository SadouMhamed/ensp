"use server";

import { z } from "zod";
import { actionFailure, toDate } from "@/lib/api/action-result";
import { apiFetch } from "@/lib/api/server";
import type { Session } from "@/lib/api/types";
import { requireAdmin, requireUser } from "@/lib/dal";

export type SessionActionResult = { ok: true } | { ok: false; error: string };

/** A signed-in device. The session secret (cookie) is never sent by the API. */
export type UserSessionRow = {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
  /** The session of the browser making the request. */
  isCurrent: boolean;
};

export type UserSessionsResult =
  | { ok: true; sessions: UserSessionRow[] }
  | { ok: false; error: string };

const idSchema = z.string().trim().min(1).max(200);

const CURRENT_SESSION_ERROR =
  "This is your current session. Use “Log out” in your menu instead.";
const ENDED = "This session has already ended.";

/** Task 35: GET a list of sessions from the API and turn its dates back into Date objects. */
async function loadSessions(path: string): Promise<UserSessionsResult> {
  try {
    const rows = await apiFetch<Session[]>(path);
    return {
      ok: true,
      sessions: rows.map((s) => ({
        id: s.id,
        createdAt: toDate(s.createdAt),
        updatedAt: toDate(s.updatedAt),
        expiresAt: toDate(s.expiresAt),
        ipAddress: s.ipAddress,
        userAgent: s.userAgent,
        isCurrent: s.isCurrent,
      })),
    };
  } catch (error) {
    return actionFailure(error, "This user no longer exists.");
  }
}

/** Sends a "sign out" call; 404 = already ended, 409 = this very device. */
async function revoke(path: string, method: "DELETE" | "POST"): Promise<SessionActionResult> {
  try {
    await apiFetch<void>(path, { method });
  } catch (error) {
    return actionFailure(error, ENDED);
  }
  return { ok: true };
}

/* ───────────── Admin: any user's sessions (Users page) ─────────────
 * Every action re-checks that the caller is an admin (requireAdmin); the API checks again
 * (/api/admin/users/** and /api/admin/sessions/** are admin only). */

/** Loads one user's active sessions. */
export async function getUserSessionsAction(userId: string): Promise<UserSessionsResult> {
  await requireAdmin();
  const parsed = idSchema.safeParse(userId);
  if (!parsed.success) return { ok: false, error: "Invalid user." };
  return loadSessions(`/api/admin/users/${encodeURIComponent(parsed.data)}/sessions`);
}

/** Sign out one device of any user. */
export async function revokeSessionAction(sessionId: string): Promise<SessionActionResult> {
  const me = await requireAdmin();
  const parsed = idSchema.safeParse(sessionId);
  if (!parsed.success) return { ok: false, error: "Invalid session." };
  if (parsed.data === me.sessionId) return { ok: false, error: CURRENT_SESSION_ERROR };
  return revoke(`/api/admin/sessions/${encodeURIComponent(parsed.data)}`, "DELETE");
}

/** Sign out every device of one user (for the admin themself: every device except this one). */
export async function revokeUserSessionsAction(userId: string): Promise<SessionActionResult> {
  await requireAdmin();
  const parsed = idSchema.safeParse(userId);
  if (!parsed.success) return { ok: false, error: "Invalid user." };
  return revoke(
    `/api/admin/users/${encodeURIComponent(parsed.data)}/sessions/revoke-all`,
    "POST",
  );
}

/* ───────────── Everyone: my own sessions (user menu → My sessions) ─────────────
 * Any signed-in user may see and sign out ONLY their own devices (/api/me/sessions):
 * the API looks only among the sessions of the signed-in account. */

/** Loads the signed-in user's active sessions. */
export async function getMySessionsAction(): Promise<UserSessionsResult> {
  await requireUser();
  return loadSessions("/api/me/sessions");
}

/** Sign out one of my other devices. */
export async function revokeMySessionAction(sessionId: string): Promise<SessionActionResult> {
  const me = await requireUser();
  const parsed = idSchema.safeParse(sessionId);
  if (!parsed.success) return { ok: false, error: "Invalid session." };
  if (parsed.data === me.sessionId) return { ok: false, error: CURRENT_SESSION_ERROR };
  return revoke(`/api/me/sessions/${encodeURIComponent(parsed.data)}`, "DELETE");
}

/** Sign out all my devices except this one. */
export async function revokeMyOtherSessionsAction(): Promise<SessionActionResult> {
  await requireUser();
  return revoke("/api/me/sessions/revoke-others", "POST");
}
