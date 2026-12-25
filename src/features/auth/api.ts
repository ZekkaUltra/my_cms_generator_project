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

/** Emails the logged-in user a new link to confirm their address. */
export function sendVerificationEmail(): Promise<void> {
  return apiClient<void>("/auth/account?action=send-verification", { method: "POST" });
}

/** Confirms an email address with the token from the emailed link. */
export function verifyEmail(token: string): Promise<void> {
  return apiClient<void>("/auth/account?action=verify-email", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}

/** Asks for a password-reset email. Succeeds whether or not the account exists. */
export function forgotPassword(email: string): Promise<void> {
  return apiClient<void>("/auth/account?action=forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

/** Sets a new password with the token from the emailed link. */
export function resetPassword(input: { token: string; newPassword: string }): Promise<void> {
  return apiClient<void>("/auth/account?action=reset-password", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
