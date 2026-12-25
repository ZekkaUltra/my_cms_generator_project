import type { ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { useSiteParam } from "@/features/sites/hooks";
import { useAuth } from "./authContext";

/**
 * Wraps routes that need a logged-in user. Sends visitors to /login and
 * remembers where they wanted to go.
 *
 * Note: this only hides screens. The real protection is on the server
 * (requireUser / requireSiteRole), because anyone can change frontend code
 * in their browser.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <p className="muted">Loading…</p>;
  if (!user) {
    const from = location.pathname + location.search + location.hash;
    return <Navigate to="/login" replace state={{ from }} />;
  }
  return children;
}

/** Wraps a site's admin: the user must be a member of the `:site` in the URL. */
export function RequireSiteAccess({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const site = useSiteParam();

  if (!user?.sites.some((s) => s.subdomain === site)) {
    return (
      <div className="not-found">
        <h1>No access</h1>
        <p>Your account doesn’t have access to this site’s admin.</p>
        <Link to="/admin">← Your sites</Link>
      </div>
    );
  }
  return children;
}
