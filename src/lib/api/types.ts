/**
 * Task 32: the objects the Java Spring Boot API sends back
 * (Notion page "Contrat d'API v1.0.0", section "Objets renvoyés").
 * Dates are ISO-8601 strings in UTC, e.g. "2026-12-09T14:30:00Z".
 * Type-only file: safe to import from server AND browser code.
 */
import type { JSONContent } from "@tiptap/react";
import type { SectionKey } from "@/lib/validations/sections";

export type { SectionKey };

/** ISO-8601 date in UTC, as sent by the API. */
export type IsoDate = string;

export type Role = "admin" | "editor";
/** An admin can do everything, so the API always sends [] for admins. */
export type Permission = "posts" | "media" | "sections";

/** The visitor who is signed in (GET /api/auth/me, POST /api/auth/login, PATCH /api/me). */
export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: Role;
  permissions: Permission[];
  sessionId: string;
};

/** A user in the dashboard list (admin only). */
export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  permissions: Permission[];
  createdAt: IsoDate;
};

/** A signed-in device. The session token itself is never sent. */
export type Session = {
  id: string;
  createdAt: IsoDate;
  updatedAt: IsoDate;
  expiresAt: IsoDate;
  ipAddress: string | null;
  userAgent: string | null;
  isCurrent: boolean;
};

/** A photo of the media library. */
export type Media = {
  id: string;
  url: string;
  filename: string;
  mimeType: string;
  size: number;
  width: number | null;
  height: number | null;
  altText: string | null;
  createdAt: IsoDate | null;
};

/** Where a photo is used (names of sections and article titles). */
export type MediaUsage = {
  sections: string[];
  articleTexts: string[];
  covers: string[];
};

export type PostStatus = "draft" | "published";

/** An article in a public list (blog page, home page). */
export type PostSummary = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  publishedAt: IsoDate | null;
  cover: { url: string; altText: string | null } | null;
};

/** A published article, with its text (public page /blog/[slug]). */
export type Post = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: JSONContent | null;
  publishedAt: IsoDate | null;
  cover: Media | null;
  author: { name: string } | null;
};

/** An article in the dashboard list (drafts included). */
export type PostAdminRow = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  status: PostStatus;
  publishedAt: IsoDate | null;
  createdAt: IsoDate;
  updatedAt: IsoDate;
};

/** An article opened in the dashboard editor. */
export type PostDetail = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: JSONContent | null;
  status: PostStatus;
  publishedAt: IsoDate | null;
  coverMediaId: string | null;
  cover: { id: string; url: string; altText: string | null } | null;
};

/**
 * A section of the website. saved: false + content: null = never changed (or no longer valid):
 * Next.js then shows the original content from src/content/site.ts.
 */
export type Section = {
  key: SectionKey;
  visible: boolean;
  saved: boolean;
  content: unknown;
  updatedAt: IsoDate | null;
};

export type SectionStatus = {
  key: SectionKey;
  saved: boolean;
  visible: boolean;
  updatedAt: IsoDate | null;
};

/** Numbers of the dashboard home page. */
export type Stats = {
  totalPosts: number;
  publishedPosts: number;
  draftPosts: number;
  publishedThisMonth: number;
  mediaFiles: number;
  users: number;
};

/** A draft article to finish (dashboard home page). */
export type Draft = { id: string; title: string; updatedAt: IsoDate | null };

/** One page of a dashboard list: ?page=0&size=20 (size 100 max). */
export type Page<T> = {
  content: T[];
  page: {
    size: number;
    number: number;
    totalElements: number;
    totalPages: number;
  };
};

/** Every API error (RFC 9457 "Problem Details"). */
export type ProblemDetail = {
  type?: string;
  title?: string;
  status: number;
  detail?: string;
  instance?: string;
  /** Only for form errors: which field to show in red. */
  errors?: { field: string; message: string }[];
};
