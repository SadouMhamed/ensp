import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { siteSections } from "@/db/schema";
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

async function readSection<K extends SectionKey>(
  key: K,
): Promise<SectionState<K>> {
  const def = SECTIONS[key];
  const defaults = def.defaults as SectionContent<K>;
  const row = await db.query.siteSections.findFirst({
    where: eq(siteSections.key, key),
  });
  if (!row)
    return { visible: true, content: defaults, saved: false, updatedAt: null };

  const parsed = def.schema.safeParse(row.data);
  return {
    visible: def.hideable ? row.visible : true,
    // Invalid or empty saved content → fall back to the original so the site never breaks.
    content: parsed.success ? (parsed.data as SectionContent<K>) : defaults,
    saved: parsed.success,
    updatedAt: row.updatedAt,
  };
}

/** Website: cached, refreshed when the dashboard saves (updateTag("section:<key>")). */
export async function getSection<K extends SectionKey>(key: K) {
  "use cache";
  cacheTag(`section:${key}`);
  cacheLife("days");
  return readSection(key);
}

/**
 * Task 35: dashboard editor, always fresh (GET /api/admin/sections/{key}).
 * Never saved (or no longer valid) → the original content of site.ts, like the website.
 */
export async function getSectionForEdit<K extends SectionKey>(
  key: K,
): Promise<SectionState<K>> {
  const def = SECTIONS[key];
  const defaults = def.defaults as SectionContent<K>;
  const section = await apiFetch<Section>(`/api/admin/sections/${key}`);
  const parsed = section.saved ? def.schema.safeParse(section.content) : null;
  return {
    visible: def.hideable ? section.visible : true,
    content: parsed?.success ? (parsed.data as SectionContent<K>) : defaults,
    saved: Boolean(parsed?.success),
    updatedAt: toDate(section.updatedAt),
  };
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
