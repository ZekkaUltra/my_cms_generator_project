import { useQuery } from "@tanstack/react-query";
import { fetchDraftPage, fetchPages, fetchPublishedPage } from "../api";

/**
 * Query keys in one place so caching and invalidation stay consistent.
 * Public and admin versions of a page are cached separately: the admin sees
 * the draft, visitors see the published revision.
 */
export const pageKeys = {
  adminList: ["admin", "pages"] as const,
  adminPage: (slug: string) => ["admin", "pages", slug] as const,
  publicPage: (slug: string) => ["public", "pages", slug] as const,
};

/** Public site: the published page. */
export function usePublishedPage(slug: string) {
  return useQuery({
    queryKey: pageKeys.publicPage(slug),
    queryFn: () => fetchPublishedPage(slug),
  });
}

/** Admin: every page, drafts included. */
export function usePages() {
  return useQuery({ queryKey: pageKeys.adminList, queryFn: fetchPages });
}

/** Admin: one page's draft. */
export function useDraftPage(slug: string) {
  return useQuery({
    queryKey: pageKeys.adminPage(slug),
    queryFn: () => fetchDraftPage(slug),
  });
}
