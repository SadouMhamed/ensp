/**
 * Task 33: sign in, sign out and "forgot password" through the Java API
 * (API contract, "1. Connexion"). Browser code only (Client Components).
 *
 * Every call goes through api() (src/lib/api/client.ts): same-site /api/auth/…,
 * forwarded to Spring Boot, with the CSRF token added for POST.
 */
import { api, refreshCsrfToken } from "./client";
import { ApiError } from "./errors";
import type { CurrentUser } from "./types";

/** POST /api/auth/login → the API sets the SESSION cookie (HttpOnly). */
export async function login(email: string, password: string): Promise<CurrentUser> {
  return api<CurrentUser>("/api/auth/login", {
    method: "POST",
    body: { email, password },
  });
}

/**
 * POST /api/auth/logout → session deleted in the database, SESSION cookie removed.
 * Then a fresh CSRF token is asked for (the API drops the old one at logout).
 * "Not signed in any more" (401) counts as success.
 */
export async function logout(): Promise<void> {
  try {
    await api<void>("/api/auth/logout", { method: "POST" });
  } catch (error) {
    if (!(error instanceof ApiError && error.isUnauthorized)) throw error;
  }
  await refreshCsrfToken().catch(() => {
    // Not needed to finish signing out: the next POST asks for a token by itself.
  });
}

/**
 * POST /api/auth/password/forgot → always 202 (whether the account exists or not).
 * The e-mail contains {SITE_URL}/reset-password?token=… (valid 30 minutes).
 */
export async function requestPasswordReset(email: string): Promise<void> {
  await api<void>("/api/auth/password/forgot", { method: "POST", body: { email } });
}

/** POST /api/auth/password/reset → 204; the link is used up and every device is signed out. */
export async function resetPassword(token: string, newPassword: string): Promise<void> {
  await api<void>("/api/auth/password/reset", {
    method: "POST",
    body: { token, newPassword },
  });
}

/** French messages for the sign-in pages (the API's own messages are in English). */
export const AUTH_MESSAGES = {
  network: "Impossible de joindre le serveur. Vérifiez votre connexion et réessayez.",
  tooMany: "Trop de tentatives. Patientez quelques minutes puis réessayez.",
  badLogin: "E-mail ou mot de passe incorrect",
  server: "Le serveur a rencontré un problème. Réessayez dans un instant.",
  generic: "Une erreur est survenue. Réessayez.",
} as const;

/**
 * Task 39: after 5 wrong passwords in 15 minutes the API answers 429 with Retry-After (seconds).
 * Tell the person how long to wait, in whole minutes.
 */
export function tooManyMessage(retryAfter?: number): string {
  if (!retryAfter || retryAfter <= 0) return AUTH_MESSAGES.tooMany;
  const minutes = Math.ceil(retryAfter / 60);
  return `Trop de tentatives. Réessayez dans ${minutes} minute${minutes > 1 ? "s" : ""}.`;
}
