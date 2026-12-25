/**
 * Single place for talking to the backend. Every feature's `api.ts` should
 * go through this so base URL, credentials and error handling stay consistent.
 *
 * Authentication uses an HttpOnly session cookie set by /api/auth/session: the
 * browser sends it automatically, and page JavaScript never sees the token.
 *
 * Set the backend URL in a `.env.local` file: VITE_API_URL=http://localhost:3000
 */
const BASE_URL = import.meta.env.VITE_API_URL ?? "/api";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function apiClient<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  // `new Headers()` accepts every form the caller may pass (plain object,
  // array of pairs or a Headers instance). Caller values win over defaults.
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    credentials: "same-origin",
    headers,
  });

  if (!response.ok) {
    // The API answers errors as { "error": "message" }.
    const body = await response.json().catch(() => null);
    const message =
      typeof body?.error === "string" ? body.error : response.statusText;
    throw new ApiError(response.status, message);
  }

  // 204 No Content has no body to parse.
  return (response.status === 204 ? undefined : await response.json()) as T;
}

/** Returns `null` instead of throwing when the API answers 404. */
export async function nullIfNotFound<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}
