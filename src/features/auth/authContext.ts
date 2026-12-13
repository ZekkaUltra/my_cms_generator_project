import { createContext, useContext } from "react";

export type Role = "admin" | "editor" | "viewer";

/** The logged-in user, as returned by /api/auth/me. */
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  /** Role on the current site, or null if the user isn't a member of it. */
  role: Role | null;
}

export interface AuthContextValue {
  user: AuthUser | null;
  /** True while checking whether a session cookie is still valid. */
  isLoading: boolean;
  /** Throws an ApiError (401) on wrong credentials. */
  login: (email: string, password: string) => Promise<void>;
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
