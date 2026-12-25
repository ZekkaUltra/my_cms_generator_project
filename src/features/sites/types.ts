import type { Role } from "../auth/authContext.js";

/** A site the logged-in user belongs to, with their role on it. */
export interface SiteSummary {
  subdomain: string;
  name: string;
  role: Role;
}

/** What visitors need to show a site's header: its name and menu. */
export interface PublicSite {
  subdomain: string;
  name: string;
  /** Published pages, home first. */
  pages: { slug: string; title: string }[];
}
