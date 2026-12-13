"use server";

import { refresh } from "next/cache";
import { actionFailure } from "@/lib/api/action-result";
import { ApiError } from "@/lib/api/errors";
import { apiFetch } from "@/lib/api/server";
import type { CurrentUser } from "@/lib/api/types";
import { requireUser } from "@/lib/dal";
import {
  changePasswordSchema,
  updateNameSchema,
  type ChangePasswordInput,
  type UpdateNameInput,
} from "@/lib/validations/account";

/** `field` says which input the error belongs to, so the form can highlight it. */
export type AccountActionResult =
  | { ok: true }
  | { ok: false; error: string; field?: string };

/**
 * Task 35: Settings page actions, through the Java API (/api/me).
 * Each user may only change THEIR OWN account: the API applies the change to the account
 * of the session cookie (there is no user id in the request to tamper with).
 */

export async function updateNameAction(input: UpdateNameInput): Promise<AccountActionResult> {
  await requireUser();
  const parsed = updateNameSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue.message, field: String(issue.path[0]) };
  }

  try {
    await apiFetch<CurrentUser>("/api/me", { method: "PATCH", body: { name: parsed.data.name } });
  } catch (error) {
    return actionFailure(error);
  }

  refresh(); // the sidebar shows the new name right away
  return { ok: true };
}

export async function changePasswordAction(
  input: ChangePasswordInput,
): Promise<AccountActionResult> {
  await requireUser();
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue.message, field: String(issue.path[0]) };
  }
  const { currentPassword, newPassword, revokeOtherSessions } = parsed.data;

  try {
    // The API limits tries (5 per minute → 429) so a stolen session can't guess the password.
    await apiFetch<void>("/api/me/password", {
      method: "PUT",
      body: { currentPassword, newPassword, revokeOtherSessions },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 429) {
      const wait = error.retryAfter ?? 60;
      return {
        ok: false,
        error: `Too many attempts. Try again in ${wait} second${wait === 1 ? "" : "s"}.`,
      };
    }
    return actionFailure(error);
  }

  refresh();
  return { ok: true };
}
