import { adminPath } from "@/shared/lib/paths";
import type { AuthUser } from "./authContext";

/** Where to go once logged in: straight to the site if there's only one. */
export function homeFor(user: AuthUser): string {
  return user.sites.length === 1 ? adminPath(user.sites[0].subdomain) : "/admin";
}
