/**
 * Task 32: turns an API error (RFC 9457 Problem Details) into one typed error,
 * used the same way on the server and in the browser.
 */
import type { ProblemDetail } from "./types";

export class ApiError extends Error {
  /** HTTP status (0 = the API could not be reached at all). */
  readonly status: number;
  readonly title?: string;
  readonly detail?: string;
  /** Form errors: field name → message (first message per field). */
  readonly fieldErrors: Readonly<Record<string, string>>;
  /** 429 only: seconds to wait before trying again (Retry-After header). */
  readonly retryAfter?: number;
  readonly problem?: ProblemDetail;

  constructor(
    status: number,
    message: string,
    options: { problem?: ProblemDetail; retryAfter?: number; cause?: unknown } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = "ApiError";
    this.status = status;
    this.problem = options.problem;
    this.title = options.problem?.title;
    this.detail = options.problem?.detail;
    this.retryAfter = options.retryAfter;
    const fields: Record<string, string> = {};
    for (const e of options.problem?.errors ?? []) {
      if (e?.field && !(e.field in fields)) fields[e.field] = e.message;
    }
    this.fieldErrors = fields;
  }

  /** 401: not signed in (or wrong e-mail / password on login). */
  get isUnauthorized() {
    return this.status === 401;
  }

  /** 403: signed in without the permission, or missing CSRF token. */
  get isForbidden() {
    return this.status === 403;
  }

  get isNotFound() {
    return this.status === 404;
  }

  /** True when the API said which form fields are wrong. */
  get hasFieldErrors() {
    return Object.keys(this.fieldErrors).length > 0;
  }
}

/** Message shown to the person when the API answers without a usable detail. */
const FALLBACK: Record<number, string> = {
  0: "Cannot reach the server. Check your connection and try again.",
  401: "Please sign in again.",
  403: "You don't have access to this.",
  404: "This item no longer exists.",
  413: "The file is too large.",
  429: "Too many attempts. Please wait a moment and try again.",
};

function isProblem(value: unknown): value is ProblemDetail {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { status?: unknown }).status === "number"
  );
}

/** Builds the ApiError of a failed response (never throws itself). */
export async function toApiError(res: Response): Promise<ApiError> {
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // Not JSON (e.g. a proxy or host error page): keep the status only.
  }
  const problem = isProblem(body) ? body : undefined;
  const retry = Number(res.headers.get("Retry-After"));
  const message =
    problem?.detail ||
    FALLBACK[res.status] ||
    (res.status >= 500
      ? "The server had a problem. Please try again later."
      : "Something went wrong. Please try again.");
  return new ApiError(res.status, message, {
    problem,
    retryAfter: Number.isFinite(retry) && retry > 0 ? retry : undefined,
  });
}

/** The API could not be reached (network down, API asleep, wrong API_URL…). */
export function networkError(cause: unknown): ApiError {
  return new ApiError(0, FALLBACK[0], { cause });
}

/** Reads a successful response: JSON, or undefined for 204 / empty bodies. */
export async function readJson<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** A readable message for any error (for toasts and form banners). */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Please try again.";
}

/**
 * Puts the API's field errors on a form. Example with react-hook-form:
 *   applyFieldErrors(err, (field, message) => form.setError(field as never, { message }))
 * Returns true if at least one field was marked.
 */
export function applyFieldErrors(
  error: unknown,
  setFieldError: (field: string, message: string) => void,
): boolean {
  if (!(error instanceof ApiError) || !error.hasFieldErrors) return false;
  for (const [field, message] of Object.entries(error.fieldErrors)) {
    setFieldError(field, message);
  }
  return true;
}
