import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { useAuth, type Role } from "./authContext";

interface RequireAuthProps {
  children: ReactNode;
  /** Roles allowed to see the content. Defaults to any member of the site. */
  roles?: Role[];
}

/**
 * Wraps routes that need a logged-in user. Sends visitors to /login and
 * remembers where they wanted to go.
 *
 * Note: this only hides screens. The real protection is on the server
 * (requireSiteRole), because anyone can change frontend code in their browser.
 */
export function RequireAuth({
  children,
  roles = ["admin", "editor", "viewer"],
}: RequireAuthProps) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <p className="muted">Loading…</p>;

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (!user.role || !roles.includes(user.role)) {
    return (
      <div className="not-found">
        <h1>No access</h1>
        <p>Your account doesn’t have access to this site’s admin.</p>
      </div>
    );
  }

  return children;
}
