import { createContext, useContext } from "react";

export type Role = "admin" | "editor" | "viewer";

export interface User {
  name: string;
  role: Role;
}

export interface AuthContextValue {
  user: User | null;
  login: (name: string) => void;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return context;
}
