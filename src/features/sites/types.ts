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

/** Someone who belongs to a site, or was invited to it, as its admins see them. */
export interface Member {
  userId: string;
  name: string;
  email: string;
  role: Role;
  /** True while the person hasn't accepted the invitation: no access yet. */
  pending: boolean;
}
