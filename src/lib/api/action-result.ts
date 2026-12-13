import "server-only";
import { ApiError } from "./errors";

/**
 * Task 35: turns an error from the Java API into the `{ ok: false, error, field? }` result
 * the dashboard forms already know (Server Actions never throw to the browser).
 *
 * - The API names the wrong field (e.g. slug already used) → that message, and the field.
 * - Otherwise the API's own message (Problem Details "detail"), or `notFound` for a 404.
 * - Anything else (a bug) is logged on the server and shown as a generic message.
 */
export type ActionFailure = { ok: false; error: string; field?: string };

export function actionFailure(error: unknown, notFound?: string): ActionFailure {
  if (error instanceof ApiError) {
    if (error.isNotFound && notFound) return { ok: false, error: notFound };
    const [first] = Object.entries(error.fieldErrors);
    if (first) return { ok: false, error: first[1], field: first[0] };
    if (error.status >= 500 || error.status === 0) console.error(error);
    return { ok: false, error: error.message };
  }
  console.error(error);
  return { ok: false, error: "Something went wrong. Please try again." };
}

/** API dates are ISO strings; the dashboard screens format real Date objects. */
export function toDate(value: string): Date;
export function toDate(value: string | null | undefined): Date | null;
export function toDate(value: string | null | undefined): Date | null {
  return value ? new Date(value) : null;
}
