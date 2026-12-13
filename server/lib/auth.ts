import { HttpError } from "./http.js";

/**
 * Guard for admin endpoints.
 *
 * Real login is not built yet, so this refuses every request unless
 * ALLOW_UNAUTHENTICATED_ADMIN is "true" (set it in .env for local development
 * only). This keeps drafts private on Vercel until real auth exists.
 *
 * TODO: verify the session/token, load the user, and check their role in
 * site_members for the current site.
 */
export function requireAdmin(_request: Request): void {
  if (process.env.ALLOW_UNAUTHENTICATED_ADMIN === "true") return;
  throw new HttpError(401, "Authentication required");
}
