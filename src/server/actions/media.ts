"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { actionFailure } from "@/lib/api/action-result";
import { apiFetch } from "@/lib/api/server";
import type { Media, MediaUsage } from "@/lib/api/types";
import { requirePermission } from "@/lib/dal";

type Result = { ok: true } | { ok: false; error: string };

const GONE = "This photo no longer exists.";

/**
 * Task 35: change the description (alt text) of a photo through the Java API
 * (PATCH /api/admin/media/{id}). Requires the "Media library" privilege.
 */
export async function updateMediaAlt(id: string, altText: string): Promise<Result> {
  await requirePermission("media");
  const parsed = z
    .object({ id: z.uuid(), altText: z.string().trim().max(300) })
    .safeParse({ id, altText });
  if (!parsed.success) return { ok: false, error: "Invalid description." };

  try {
    await apiFetch<Media>(`/api/admin/media/${parsed.data.id}`, {
      method: "PATCH",
      body: { altText: parsed.data.altText || null },
    });
  } catch (error) {
    return actionFailure(error, GONE);
  }
  refresh();
  return { ok: true };
}

/**
 * Task 35: delete a photo (DELETE /api/admin/media/{id}).
 * The API refuses (409, with the places in its message) while a website section or an
 * article's text shows it; article covers are simply removed.
 */
export async function deleteMedia(id: string): Promise<Result> {
  await requirePermission("media");
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Invalid photo." };

  try {
    // Asked first only to know whether article covers change (to refresh the news pages).
    const usage = await apiFetch<MediaUsage>(`/api/admin/media/${id}/usage`);
    await apiFetch<void>(`/api/admin/media/${id}`, { method: "DELETE" });
    if (usage.covers.length > 0) updateTag("posts");
  } catch (error) {
    return actionFailure(error, GONE);
  }
  refresh();
  return { ok: true };
}
