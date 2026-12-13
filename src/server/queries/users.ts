import "server-only";
import { toDate } from "@/lib/api/action-result";
import { apiFetchAll } from "@/lib/api/server";
import type { User } from "@/lib/api/types";

/**
 * Task 35: Users page (GET /api/admin/users, every page). Admins first, then newest.
 * Call only after requireAdmin() (the API refuses editors anyway: 403).
 */
export async function getUsersForAdmin() {
  const rows = await apiFetchAll<User>("/api/admin/users");
  return rows
    .map((r) => ({
      ...r,
      role: r.role === "admin" ? ("admin" as const) : ("editor" as const),
      createdAt: toDate(r.createdAt),
    }))
    .sort(
      (a, b) =>
        Number(b.role === "admin") - Number(a.role === "admin") ||
        b.createdAt.getTime() - a.createdAt.getTime(),
    );
}

export type AdminUserRow = Awaited<ReturnType<typeof getUsersForAdmin>>[number];
