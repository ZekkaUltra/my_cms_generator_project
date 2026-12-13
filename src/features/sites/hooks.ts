import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router";
import { authKeys } from "@/features/auth/api";
import { useAuth, type AuthUser, type Role } from "@/features/auth/authContext";
import { createSite, fetchPublicSite } from "./api";
import type { SiteSummary } from "./types";

export const siteKeys = {
  public: (site: string) => ["public", site] as const,
  publicInfo: (site: string) => ["public", site, "site"] as const,
};

/** Public site: name and menu. */
export function usePublicSite(site: string) {
  return useQuery({ queryKey: siteKeys.publicInfo(site), queryFn: () => fetchPublicSite(site) });
}

/** The `:site` part of the current URL. */
export function useSiteParam(): string {
  return useParams().site ?? "";
}

/**
 * Admin: the site in the URL, with the user's role on it. Use under
 * <RequireSiteAccess>, which already checked the user is a member.
 */
export function useCurrentSite(): SiteSummary {
  const subdomain = useSiteParam();
  const { user } = useAuth();
  return (
    user?.sites.find((s) => s.subdomain === subdomain) ?? {
      subdomain,
      name: subdomain,
      role: "viewer",
    }
  );
}

export function canEdit(role: Role): boolean {
  return role === "admin" || role === "editor";
}

/** Creates a site and adds it to the user's list right away. */
export function useCreateSite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createSite,
    onSuccess: (site) => {
      queryClient.setQueryData<AuthUser | null>(authKeys.me, (user) =>
        user ? { ...user, sites: [...user.sites, site] } : user,
      );
    },
  });
}
