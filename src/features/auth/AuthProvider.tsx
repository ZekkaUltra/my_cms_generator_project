import { useMemo, useState, type ReactNode } from "react";
import { AuthContext, type User } from "./authContext";

const STORAGE_KEY = "cms-user";

function loadUser(): User | null {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved ? (JSON.parse(saved) as User) : null;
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
