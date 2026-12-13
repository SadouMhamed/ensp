import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { posts } from "@/db/schema";
import { toDate } from "@/lib/api/action-result";
import { ApiError } from "@/lib/api/errors";
import { apiFetch, apiFetchAll } from "@/lib/api/server";
import type { PostAdminRow, PostDetail } from "@/lib/api/types";

/** Public site: cached, refreshed when the dashboard calls updateTag("posts"). */
export async function getPublishedPosts() {
  "use cache";
  cacheTag("posts");
  cacheLife("days");
  return db.query.posts.findMany({
    where: eq(posts.status, "published"),
    orderBy: desc(posts.publishedAt),
    with: { cover: true },
  });
}

/** Home page "Latest news": only what the cards show (no article body). */
export async function getLatestPosts(limit = 3) {
  "use cache";
  cacheTag("posts");
  cacheLife("days");
  return db.query.posts.findMany({
    where: eq(posts.status, "published"),
    orderBy: desc(posts.publishedAt),
    limit,
    columns: {
      id: true,
      title: true,
      slug: true,
      excerpt: true,
      publishedAt: true,
    },
    with: { cover: { columns: { url: true, altText: true } } },
  });
}

export async function getPostBySlug(slug: string) {
  "use cache";
  cacheTag("posts", `post:${slug}`);
  cacheLife("days");
  return db.query.posts.findFirst({
    where: and(eq(posts.slug, slug), eq(posts.status, "published")),
    with: { cover: true, author: { columns: { name: true } } },
  });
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
