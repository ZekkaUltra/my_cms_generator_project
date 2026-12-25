import { useMemo, useState, type ReactNode } from "react";
import { AuthContext, type Role, type User } from "./authContext";

const STORAGE_KEY = "cms-user";

const ROLES: readonly Role[] = ["admin", "editor", "viewer"];

function isUser(value: unknown): value is User {
  if (typeof value !== "object" || value === null) return false;
  const { name, role } = value as Partial<User>;
  return typeof name === "string" && ROLES.includes(role as Role);
}

/** Reads the saved user. Anything unreadable or malformed means "logged out". */
function loadUser(): User | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = saved ? JSON.parse(saved) : null;
    return isUser(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * FAKE authentication for development: anyone can log in with any name.
 * Replace `login` with a call to your backend (which should return a token)
 * before going to production.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(loadUser);

  const value = useMemo(
    () => ({
      user,
      login: (name: string) => {
        const newUser: User = { name, role: "admin" };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newUser));
        setUser(newUser);
      },
      logout: () => {
        localStorage.removeItem(STORAGE_KEY);
        setUser(null);
      },
    }),
    [user],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
