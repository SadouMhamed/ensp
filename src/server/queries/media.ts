import "server-only";
import { ApiError } from "@/lib/api/errors";
import { apiFetchAll } from "@/lib/api/server";
import type { Media } from "@/lib/api/types";

/** A photo of the media library, as the Java API sends it (dates are ISO strings). */
export type MediaItem = Media;

/**
 * Task 35: the media library, newest first (GET /api/admin/media, every page).
 *
 * The API lets only admins and people with the "Media library" privilege read this list.
 * The section and article editors also show it in their photo pickers: someone who can edit
 * sections or articles but not the library gets an empty picker instead of an error page.
 */
export async function getAllMedia(): Promise<MediaItem[]> {
  try {
    return await apiFetchAll<MediaItem>("/api/admin/media");
  } catch (error) {
    if (error instanceof ApiError && error.isForbidden) return [];
    throw error;
  }
}
