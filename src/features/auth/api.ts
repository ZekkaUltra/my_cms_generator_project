import { ApiError, apiClient } from "@/shared/lib/apiClient";
import type { AuthUser } from "./authContext";
import type { RegisterInput } from "./authSchemas";

export const authKeys = {
  me: ["auth", "me"] as const,
};

/** The current user, or null when not logged in. */
export async function fetchMe(): Promise<AuthUser | null> {
  try {
    return await apiClient<AuthUser | null>("/auth/session");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export function login(email: string, password: string): Promise<AuthUser> {
  return apiClient<AuthUser>("/auth/session", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function register(input: RegisterInput): Promise<AuthUser> {
  return apiClient<AuthUser>("/auth/account", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function logout(): Promise<void> {
  return apiClient<void>("/auth/session", { method: "DELETE" });
}

/** Throws an ApiError (400) if the current password is wrong. */
export function changePassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  return apiClient<void>("/auth/account", { method: "PUT", body: JSON.stringify(input) });
}
