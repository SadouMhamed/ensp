"use server";

import { refresh } from "next/cache";
import { actionFailure } from "@/lib/api/action-result";
import { apiFetch } from "@/lib/api/server";
import type { User } from "@/lib/api/types";
import { requireAdmin } from "@/lib/dal";
import { cleanPermissions } from "@/lib/permissions";
import {
  createUserSchema,
  updateAccessSchema,
  type CreateUserInput,
  type UpdateAccessInput,
} from "@/lib/validations/user";

export type ActionResult = { ok: true } | { ok: false; error: string };

const GONE = "This user no longer exists.";

/**
 * Task 35: the Users page talks to the Java API (/api/admin/users/**, admins only).
 * Every action re-checks that the caller is an admin (requireAdmin); the API checks again.
 */
export async function createUserAction(input: CreateUserInput): Promise<ActionResult> {
  await requireAdmin();
  const parsed = createUserSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0].message };
  const { name, email, password, role, permissions } = parsed.data;

  try {
    await apiFetch<User>("/api/admin/users", {
      method: "POST",
      body: { name, email, password, role, permissions: cleanPermissions(role, permissions) },
    });
  } catch (error) {
    return actionFailure(error);
  }

  refresh();
  return { ok: true };
}

export async function updateUserAccessAction(
  input: UpdateAccessInput,
): Promise<ActionResult> {
  const me = await requireAdmin();
  const parsed = updateAccessSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0].message };
  const { userId, role, permissions } = parsed.data;

  // Keeps at least one admin: you can't lock yourself out (the API refuses too: 409).
  if (userId === me.id && role !== "admin") {
    return { ok: false, error: "You can't remove your own admin role." };
  }

  try {
    await apiFetch<User>(`/api/admin/users/${encodeURIComponent(userId)}/access`, {
      method: "PUT",
      body: { role, permissions: cleanPermissions(role, permissions) },
    });
  } catch (error) {
    return actionFailure(error, GONE);
  }

  refresh();
  return { ok: true };
}

/** Deletes the account, its sessions and login. Their articles/media stay (author emptied). */
export async function deleteUserAction(userId: string): Promise<ActionResult> {
  const me = await requireAdmin();
  if (userId === me.id)
    return { ok: false, error: "You can't delete your own account." };

  try {
    await apiFetch<void>(`/api/admin/users/${encodeURIComponent(userId)}`, {
      method: "DELETE",
    });
  } catch (error) {
    return actionFailure(error, GONE);
  }

  refresh();
  return { ok: true };
}
