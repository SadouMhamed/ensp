import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getApiUser } from "@/lib/api/server";
import { can, type Permission, type Role } from "@/lib/permissions";

/**
 * Data Access Layer: the ONLY place that reads the session.
 * Call these at the top of every dashboard page AND every Server Action —
 * the proxy redirect is just a fast, optimistic check, not real security.
 *
 * Task 33: the session now lives in the Java API (cookie SESSION, Spring Session).
 * We ask GET /api/auth/me with the visitor's cookie; the API answers with the user,
 * their role and permissions (re-read from the database on every call).
 *
 * With Cache Components, anything that calls these must render inside <Suspense>.
 * Wrapped in React `cache` so the layout, menu and page share one lookup per request.
 */
export const getCurrentUser = cache(async () => {
  const me = await getApiUser(); // null when not signed in (401)
  if (!me) return null;

  const { id, sessionId, name, email, image } = me;
  return {
    id,
    /** The session of this browser (lets the Sessions page mark "this device"). */
    sessionId,
    name,
    email,
    image,
    role: (me.role === "admin" ? "admin" : "editor") as Role,
    permissions: me.permissions as Permission[],
  };
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/dashboard");
  return user;
}

/** For pages: send users without this permission back to the overview. */
export async function requirePermission(permission: Permission) {
  const user = await requireUser();
  if (!can(user, permission)) redirect("/dashboard");
  return user;
}

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;
