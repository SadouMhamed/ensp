/**
 * Task 32: calls the Java Spring Boot API from the BROWSER (Client Components).
 *
 * The browser calls /api/... on this same site; Next.js forwards it to Spring Boot
 * (next.config.ts, task 31). The browser sends the cookies by itself (SESSION is HttpOnly:
 * JavaScript never sees it). For POST / PUT / PATCH / DELETE, the API also wants the
 * CSRF token: we read the XSRF-TOKEN cookie and send it in the X-XSRF-TOKEN header.
 *
 * Errors are thrown as ApiError (status, detail, fieldErrors…).
 */
import { networkError, readJson, toApiError } from "./errors";

const XSRF_COOKIE = "XSRF-TOKEN";
const XSRF_HEADER = "X-XSRF-TOKEN";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export type ApiClientInit = Omit<RequestInit, "body"> & {
  /** A plain object is sent as JSON; FormData is sent as multipart (photo upload). */
  body?: unknown;
};

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  for (const part of document.cookie.split(";")) {
    const eq = part.indexOf("=");
    if (eq > 0 && part.slice(0, eq).trim() === name) {
      return decodeURIComponent(part.slice(eq + 1).trim());
    }
  }
  return null;
}

/**
 * Asks the API for a new CSRF token (GET /api/auth/csrf sets the XSRF-TOKEN cookie).
 * Call it after login and logout (the API changes the token then).
 */
export async function refreshCsrfToken(): Promise<string> {
  let res: Response;
  try {
    res = await fetch("/api/auth/csrf", { credentials: "same-origin", cache: "no-store" });
  } catch (error) {
    throw networkError(error);
  }
  if (!res.ok) throw await toApiError(res);
  const token = readCookie(XSRF_COOKIE);
  if (!token) throw new Error("Could not get a security token from the server.");
  return token;
}

/**
 * Calls the API and returns the parsed JSON (undefined for 204).
 * `path` is the full API path from the contract, e.g. "/api/auth/me".
 */
export async function api<T>(path: string, init: ApiClientInit = {}): Promise<T> {
  const { body, headers: extraHeaders, ...rest } = init;
  const method = (rest.method ?? "GET").toUpperCase();
  const headers = new Headers(extraHeaders);
  headers.set("Accept", "application/json");

  let payload: BodyInit | undefined;
  if (body instanceof FormData || typeof body === "string") {
    payload = body; // FormData: the browser writes the multipart Content-Type itself
  } else if (body !== undefined) {
    headers.set("Content-Type", "application/json");
    payload = JSON.stringify(body);
  }

  const unsafe = !SAFE_METHODS.has(method);
  const send = async (token: string | null) => {
    if (token) headers.set(XSRF_HEADER, token);
    try {
      return await fetch(path, {
        ...rest,
        method,
        headers,
        body: payload,
        credentials: "same-origin",
      });
    } catch (error) {
      throw networkError(error);
    }
  };

  let token = unsafe ? readCookie(XSRF_COOKIE) : null;
  const hadToken = token !== null;
  if (unsafe && !token) token = await refreshCsrfToken();
  let res = await send(token);

  // The token in the cookie may be old (e.g. changed by a login in another tab):
  // get a new one and try once more. The API refuses before doing anything, so it is safe.
  if (res.status === 403 && unsafe && hadToken) {
    token = await refreshCsrfToken();
    res = await send(token);
  }

  if (!res.ok) throw await toApiError(res);
  return readJson<T>(res);
}
