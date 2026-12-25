import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { useAuth, type Role } from "./authContext";

interface RequireAuthProps {
  children: ReactNode;
  /** If set, only these roles may see the content. */
  roles?: Role[];
}

/**
 * Wraps routes that need a logged-in user. Sends visitors to /login and
 * remembers where they wanted to go.
 *
 * Note: this only hides screens. The backend must also check permissions,
 * because anyone can change frontend code in their browser.
 */
export function RequireAuth({ children, roles }: RequireAuthProps) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    const from = location.pathname + location.search + location.hash;
    return <Navigate to="/login" replace state={{ from }} />;
  }

  if (roles && !roles.includes(user.role)) {
    return <p>You don’t have permission to view this page.</p>;
  }

  return children;
}
