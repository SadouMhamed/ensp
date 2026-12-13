import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { toDate } from "@/lib/api/action-result";
import { ApiError } from "@/lib/api/errors";
import { apiFetch, apiFetchAll } from "@/lib/api/server";
import type { Page, Post, PostAdminRow, PostDetail, PostSummary } from "@/lib/api/types";

/**
 * Task 34: home page "Latest news" (3) and the news page (24), newest first, read from the
 * Java API (GET /api/posts?page=0&size=…, public) and cached. Refreshed when an article is
 * saved or deleted (tag "posts": dashboard updateTag + API POST /internal/revalidate).
 *
 * API unreachable → no news for a few minutes only (the page still works).
 */
export async function getLatestPosts(limit = 3) {
  "use cache";
  cacheTag("posts");
  let res: Page<PostSummary>;
  try {
    res = await apiFetch<Page<PostSummary>>(`/api/posts?page=0&size=${limit}`, { auth: false });
  } catch (error) {
    console.error("[posts] could not read the latest articles from the API", error);
    cacheLife("minutes");
    return [];
  }
  cacheLife("days");
  return res.content.map((post) => ({ ...post, publishedAt: toDate(post.publishedAt) }));
}

/**
 * Task 34: one published article (GET /api/posts/{slug}, public), cached.
 * Not published or unknown → undefined (the page shows "not found").
 * Any other API error is thrown, never cached: a real article must not become a 404.
 */
export async function getPostBySlug(slug: string) {
  "use cache";
  cacheTag("posts", `post:${slug}`);
  cacheLife("days");
  try {
    const post = await apiFetch<Post>(`/api/posts/${encodeURIComponent(slug)}`, { auth: false });
    return { ...post, publishedAt: toDate(post.publishedAt) };
  } catch (error) {
    if (error instanceof ApiError && error.isNotFound) return undefined;
    throw error;
  }
}

/**
 * Task 35: dashboard edit page, one article with its text (GET /api/admin/posts/{id}).
 * Not found (or not a valid id) → undefined. Call only after requirePermission("posts").
 */
export async function getPostForEdit(id: string): Promise<PostDetail | undefined> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return undefined; // not a UUID → not found
  try {
    return await apiFetch<PostDetail>(`/api/admin/posts/${id}`);
  } catch (error) {
    if (error instanceof ApiError && error.isNotFound) return undefined;
    throw error;
  }
}

/**
 * Task 35: dashboard list, drafts included, last edited first (GET /api/admin/posts, every page).
 * Call only after requirePermission("posts").
 */
export async function getAllPostsForDashboard() {
  const rows = await apiFetchAll<PostAdminRow>("/api/admin/posts");
  return rows.map((row) => ({
    ...row,
    publishedAt: toDate(row.publishedAt),
    createdAt: toDate(row.createdAt),
    updatedAt: toDate(row.updatedAt),
  }));
}
