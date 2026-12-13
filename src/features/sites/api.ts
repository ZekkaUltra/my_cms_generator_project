import { apiClient, nullIfNotFound } from "@/shared/lib/apiClient";
import type { PublicSite, SiteSummary } from "./types";

/** Public: a site's name and menu, or `null` if there's no such site. */
export function fetchPublicSite(site: string): Promise<PublicSite | null> {
  return nullIfNotFound(apiClient<PublicSite>(`/sites/${encodeURIComponent(site)}`));
}

/** Creates another site owned by the logged-in user. */
export function createSite(input: { siteName: string; subdomain: string }): Promise<SiteSummary> {
  return apiClient<SiteSummary>("/admin/sites", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
