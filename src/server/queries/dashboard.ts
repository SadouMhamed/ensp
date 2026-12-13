import "server-only";
import { toDate } from "@/lib/api/action-result";
import { apiFetch } from "@/lib/api/server";
import type { Draft, Stats } from "@/lib/api/types";

export type DashboardStats = Stats;

/** Task 35: dashboard overview numbers (GET /api/admin/dashboard/stats). Call only after requireUser(). */
export async function getDashboardStats(): Promise<DashboardStats> {
  return apiFetch<Stats>("/api/admin/dashboard/stats");
}

/**
 * Task 35: overview "Drafts to finish", newest-edited first (GET /api/admin/dashboard/drafts).
 * Call only after requirePermission("posts").
 */
export async function getDraftsToFinish(limit = 5) {
  const drafts = await apiFetch<Draft[]>(`/api/admin/dashboard/drafts?limit=${limit}`);
  return drafts.map((d) => ({ ...d, updatedAt: toDate(d.updatedAt) }));
}
