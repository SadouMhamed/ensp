"use server";

import { updateTag } from "next/cache";
import { actionFailure } from "@/lib/api/action-result";
import { apiFetch } from "@/lib/api/server";
import type { Section } from "@/lib/api/types";
import { requirePermission } from "@/lib/dal";
import {
  SECTIONS,
  isSectionKey,
  type SectionContent,
  type SectionKey,
} from "@/lib/validations/sections";

export type SaveSectionResult = { ok: true } | { ok: false; error: string };

/**
 * Task 35: save a website section through the Java API (PUT /api/admin/sections/{key}
 * with { content, visible }). Requires the "Website sections" privilege.
 * The form is checked here first (quick message), then again by the API, which also gives
 * library photos their address from the database. The website is refreshed right away.
 */
export async function saveSection<K extends SectionKey>(
  key: K,
  input: SectionContent<K>,
  visible: boolean,
): Promise<SaveSectionResult> {
  await requirePermission("sections"); // ALWAYS check access inside actions
  if (!isSectionKey(key)) return { ok: false, error: "Unknown section." };
  const def = SECTIONS[key];

  const parsed = def.schema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0].message };

  try {
    await apiFetch<Section>(`/api/admin/sections/${key}`, {
      method: "PUT",
      body: { content: parsed.data, visible: def.hideable ? visible : true },
    });
  } catch (error) {
    return actionFailure(error);
  }

  updateTag(`section:${key}`);
  return { ok: true };
}

/** Task 35: back to the original content (site.ts): DELETE /api/admin/sections/{key}. */
export async function resetSection(key: SectionKey): Promise<SaveSectionResult> {
  await requirePermission("sections");
  if (!isSectionKey(key)) return { ok: false, error: "Unknown section." };
  try {
    await apiFetch<void>(`/api/admin/sections/${key}`, { method: "DELETE" });
  } catch (error) {
    return actionFailure(error);
  }
  updateTag(`section:${key}`);
  return { ok: true };
}
