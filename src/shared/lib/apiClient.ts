/**
 * Single place for talking to the backend. Every feature's `api.ts` should
 * go through this so base URL, credentials and error handling stay consistent.
 *
 * Authentication uses an HttpOnly session cookie set by /api/auth/login: the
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
  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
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
