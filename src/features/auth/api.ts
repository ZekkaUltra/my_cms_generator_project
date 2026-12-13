import { ApiError, apiClient } from "@/shared/lib/apiClient";
import type { AuthUser } from "./authContext";
import type { RegisterInput } from "./authSchemas";

export const authKeys = {
  me: ["auth", "me"] as const,
};

/** The current user, or null when not logged in. */
export async function fetchMe(): Promise<AuthUser | null> {
  try {
    return await apiClient<AuthUser | null>("/auth/me");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export function login(email: string, password: string): Promise<AuthUser> {
  return apiClient<AuthUser>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function register(input: RegisterInput): Promise<AuthUser> {
  return apiClient<AuthUser>("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function logout(): Promise<void> {
  return apiClient<void>("/auth/logout", { method: "POST" });
}
