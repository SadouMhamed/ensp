import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { toDate } from "@/lib/api/action-result";
import { apiFetch } from "@/lib/api/server";
import type { Section, SectionStatus } from "@/lib/api/types";
import {
  SECTIONS,
  type SectionContent,
  type SectionKey,
} from "@/lib/validations/sections";

export type SectionState<K extends SectionKey> = {
  visible: boolean;
  content: SectionContent<K>;
  /** false = never edited: the original content (site.ts) is shown */
  saved: boolean;
  updatedAt: Date | null;
};

/** The original content of site.ts, shown when nothing (valid) was saved. */
function original<K extends SectionKey>(key: K): SectionState<K> {
  return {
    visible: true,
    content: SECTIONS[key].defaults as SectionContent<K>,
    saved: false,
    updatedAt: null,
  };
}

/**
 * Turns the API's Section into what the site and the editor use.
 * Never saved, or saved data no longer valid → the original content, so the site never breaks.
 */
function toState<K extends SectionKey>(key: K, section: Section): SectionState<K> {
  const def = SECTIONS[key];
  const parsed = section.saved ? def.schema.safeParse(section.content) : null;
  if (!parsed?.success) return original(key);
  return {
    visible: def.hideable ? section.visible : true,
    content: parsed.data as SectionContent<K>,
    saved: true,
    updatedAt: toDate(section.updatedAt),
  };
}

/**
 * Task 34: website, read from the Java API (GET /api/sections/{key}, public) and cached.
 * Refreshed when a section is saved: the dashboard calls updateTag and the API calls
 * POST /internal/revalidate with the tag "section:<key>".
 *
 * API unreachable (asleep, restarting…) → the original content for a few minutes only,
 * so the site still works and picks up the saved content as soon as the API is back.
 */
export async function getSection<K extends SectionKey>(key: K) {
  "use cache";
  cacheTag(`section:${key}`);
  let section: Section;
  try {
    section = await apiFetch<Section>(`/api/sections/${key}`, { auth: false });
  } catch (error) {
    console.error(`[sections] could not read "${key}" from the API`, error);
    cacheLife("minutes");
    return original(key);
  }
  cacheLife("days");
  return toState(key, section);
}

/**
 * Task 35: dashboard editor, always fresh (GET /api/admin/sections/{key}).
 */
export async function getSectionForEdit<K extends SectionKey>(
  key: K,
): Promise<SectionState<K>> {
  const section = await apiFetch<Section>(`/api/admin/sections/${key}`);
  return toState(key, section);
}

/**
 * Task 35: dashboard list (GET /api/admin/sections). Only the sections that were saved
 * are in the map (the others show "Original content").
 */
export async function getSectionStatuses() {
  const rows = await apiFetch<SectionStatus[]>("/api/admin/sections");
  return new Map(
    rows
      .filter((r) => r.saved)
      .map((r) => [r.key, { key: r.key, visible: r.visible, updatedAt: toDate(r.updatedAt) }]),
  );
}
