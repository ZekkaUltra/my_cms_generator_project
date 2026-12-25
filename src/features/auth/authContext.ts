import { createContext, useContext } from "react";
import type { SiteSummary } from "../sites/types.js";
import type { RegisterInput } from "./authSchemas.js";

export type Role = "admin" | "editor" | "viewer";

/** The logged-in user, as returned by /api/auth/session. */
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  /**
   * False until the user opens the link emailed at sign-up. Until then they
   * can't publish or invite. Always true where the site sends no email.
   */
  emailVerified: boolean;
  /** Sites the user is a member of, with their role on each. */
  sites: SiteSummary[];
  /** Sites the user was invited to and hasn't answered yet. */
  invitations: SiteSummary[];
}

export interface AuthContextValue {
  user: AuthUser | null;
  /** True while checking whether a session cookie is still valid. */
  isLoading: boolean;
  /** Throws an ApiError (401) on wrong credentials. */
  login: (email: string, password: string) => Promise<AuthUser>;
  /** Creates the account and its first site, then logs in. Throws an ApiError (400/409/429). */
  register: (input: RegisterInput) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return context;
}
