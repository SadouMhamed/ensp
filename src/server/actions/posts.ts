"use server";

import { updateTag } from "next/cache";
import { actionFailure } from "@/lib/api/action-result";
import { apiFetch } from "@/lib/api/server";
import type { PostDetail } from "@/lib/api/types";
import { requirePermission } from "@/lib/dal";
import { postSchema, type PostInput } from "@/lib/validations/post";

export type SavePostResult =
  { ok: true; id: string; slug: string } | { ok: false; error: string };

const GONE = "This article no longer exists.";

/**
 * Task 35: create (no id → POST /api/admin/posts) or update (with id → PUT /api/admin/posts/{id})
 * an article through the Java API. Requires the "Articles" privilege.
 * The API checks everything again: unique address (409), cover still in the library,
 * publish date (set on first publish, cleared when back to draft).
 * Then the public blog cache is refreshed so changes appear on the website right away.
 */
export async function savePost(
  input: PostInput & { id?: string },
): Promise<SavePostResult> {
  await requirePermission("posts"); // ALWAYS check access inside actions
  const parsed = postSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0].message };
  const data = parsed.data;

  const body = {
    title: data.title,
    slug: data.slug,
    excerpt: data.excerpt || null,
    content: data.content ?? null,
    coverMediaId: data.coverMediaId ?? null,
    status: data.status,
  };

  let saved: PostDetail;
  try {
    saved = input.id
      ? await apiFetch<PostDetail>(`/api/admin/posts/${encodeURIComponent(input.id)}`, {
          method: "PUT",
          body,
        })
      : await apiFetch<PostDetail>("/api/admin/posts", { method: "POST", body });
  } catch (error) {
    return actionFailure(error, GONE);
  }

  // "posts" covers the home page "Latest news", /blog and every /blog/[slug] (old address too).
  updateTag("posts");
  updateTag(`post:${saved.slug}`);

  return { ok: true, id: saved.id, slug: saved.slug };
}

/** Task 35: DELETE /api/admin/posts/{id}. */
export async function deletePost(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  await requirePermission("posts");
  try {
    await apiFetch<void>(`/api/admin/posts/${encodeURIComponent(id)}`, { method: "DELETE" });
  } catch (error) {
    return actionFailure(error, GONE);
  }
  updateTag("posts");
  return { ok: true };
}
