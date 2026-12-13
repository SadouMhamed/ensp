import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { ApiError, networkError, readJson, toApiError } from "./errors";
import type { CurrentUser, Page } from "./types";

/**
 * Task 32: calls the Java Spring Boot API from SERVER code
 * (Server Components, Server Actions, Route Handlers).
 *
 * The server talks to API_URL directly (no need to go through the /api proxy) and
 * forwards the visitor's cookies, so the API knows who is signed in:
 * - SESSION (the sign-in cookie) on every call;
 * - for POST / PUT / PATCH / DELETE also XSRF-TOKEN + the X-XSRF-TOKEN header (CSRF check).
 *
 * Errors are thrown as ApiError (status, detail, fieldErrors…).
 */

const SESSION_COOKIE = "SESSION";
const XSRF_COOKIE = "XSRF-TOKEN";
const XSRF_HEADER = "X-XSRF-TOKEN";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export type ApiServerInit = Omit<RequestInit, "body"> & {
  /** A plain object is sent as JSON; FormData is sent as multipart (photo upload). */
  body?: unknown;
  /**
   * true (default): forward the visitor's cookies (needs a request: not usable inside "use cache").
   * false: anonymous call for public data (/api/posts, /api/sections/…), usable inside "use cache".
   */
  auth?: boolean;
};

/** Base address of the Java API, e.g. http://localhost:8080 (no trailing slash). */
export function apiBaseUrl(): string {
  const url = process.env.API_URL?.trim().replace(/\/+$/, "");
  if (!url) {
    throw new Error(
      "API_URL is not set. Add API_URL=http://localhost:8080 to .env.local (see .env.example).",
    );
  }
  return url;
}

/**
 * Calls the API and returns the parsed JSON (undefined for 204).
 * `path` is the full API path from the contract, e.g. "/api/auth/me".
 */
export async function apiFetch<T>(path: string, init: ApiServerInit = {}): Promise<T> {
  const { body, auth = true, headers: extraHeaders, ...rest } = init;
  const method = (rest.method ?? "GET").toUpperCase();
  const headers = new Headers(extraHeaders);
  headers.set("Accept", "application/json");

  let payload: BodyInit | undefined;
  if (body instanceof FormData || typeof body === "string") {
    payload = body;
  } else if (body !== undefined) {
    headers.set("Content-Type", "application/json");
    payload = JSON.stringify(body);
  }

  if (auth) {
    const jar = await cookies();
    const sent: string[] = [];
    const session = jar.get(SESSION_COOKIE)?.value;
    if (session) sent.push(`${SESSION_COOKIE}=${session}`);
    if (!SAFE_METHODS.has(method)) {
      // Double-submit check: the API only compares the cookie with the header,
      // so a fresh token works too when the visitor has none yet.
      const token = jar.get(XSRF_COOKIE)?.value ?? (await freshCsrfToken());
      sent.push(`${XSRF_COOKIE}=${token}`);
      headers.set(XSRF_HEADER, token);
    }
    if (sent.length) headers.set("Cookie", sent.join("; "));
  }

  let res: Response;
  try {
    res = await fetch(`${apiBaseUrl()}${path}`, { ...rest, method, headers, body: payload });
  } catch (error) {
    throw networkError(error);
  }
  if (!res.ok) throw await toApiError(res);
  return readJson<T>(res);
}

/**
 * Task 35: reads EVERY page of a dashboard list (?page=0,1,… with the biggest size, 100).
 * The dashboard screens show the whole list at once (a few dozen rows at most).
 */
export async function apiFetchAll<T>(path: string): Promise<T[]> {
  const sep = path.includes("?") ? "&" : "?";
  const all: T[] = [];
  for (let page = 0; ; page++) {
    const res = await apiFetch<Page<T>>(`${path}${sep}page=${page}&size=100`);
    all.push(...res.content);
    if (page + 1 >= res.page.totalPages) return all;
  }
}

/** Asks the API for a new CSRF token (GET /api/auth/csrf → cookie XSRF-TOKEN). */
async function freshCsrfToken(): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${apiBaseUrl()}/api/auth/csrf`, { cache: "no-store" });
  } catch (error) {
    throw networkError(error);
  }
  for (const line of res.headers.getSetCookie()) {
    const [pair] = line.split(";");
    const eq = pair.indexOf("=");
    if (pair.slice(0, eq).trim() === XSRF_COOKIE) return pair.slice(eq + 1).trim();
  }
  throw new ApiError(res.ok ? 502 : res.status, "Could not get a security token from the server.");
}

/**
 * The signed-in visitor, or null if not signed in (401).
 * Called once per request even if several components ask (React cache).
 */
export const getApiUser = cache(async (): Promise<CurrentUser | null> => {
  try {
    return await apiFetch<CurrentUser>("/api/auth/me");
  } catch (error) {
    if (error instanceof ApiError && error.isUnauthorized) return null;
    throw error;
  }
});
