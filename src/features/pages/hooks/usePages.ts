import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { siteKeys } from "@/features/sites/hooks";
import {
  createPage,
  deletePage,
  fetchDraftPage,
  fetchPages,
  fetchPublishedPage,
  fetchRevisions,
  publishPage,
  saveDraft,
  unpublishPage,
  type DraftInput,
} from "../api";
import type { AdminPage } from "../types";

/**
 * Query keys in one place so caching and invalidation stay consistent.
 * Every key includes the site. Public and admin versions of a page are cached
 * separately: the admin sees the draft, visitors see the published revision.
 */
export const pageKeys = {
  adminList: (site: string) => ["admin", site, "pages"] as const,
  adminPage: (site: string, slug: string) => ["admin", site, "pages", slug] as const,
  publicPage: (site: string, slug: string) => ["public", site, "pages", slug] as const,
  revisions: (site: string, slug: string) =>
    ["admin", site, "pages", slug, "revisions"] as const,
};

/** Public site: the published page. */
export function usePublishedPage(site: string, slug: string) {
  return useQuery({
    queryKey: pageKeys.publicPage(site, slug),
    queryFn: () => fetchPublishedPage(site, slug),
  });
}

/** Admin: every page, drafts included. */
export function usePages(site: string) {
  return useQuery({ queryKey: pageKeys.adminList(site), queryFn: () => fetchPages(site) });
}

/** Admin: one page's draft. */
export function useDraftPage(site: string, slug: string) {
  return useQuery({
    queryKey: pageKeys.adminPage(site, slug),
    queryFn: () => fetchDraftPage(site, slug),
  });
}

/** After a save/publish: store the fresh page and refresh what shows it. */
function useStorePage(site: string) {
  const queryClient = useQueryClient();
  return (page: AdminPage) => {
    queryClient.setQueryData(pageKeys.adminPage(site, page.slug), page);
    void queryClient.invalidateQueries({ queryKey: pageKeys.adminList(site), exact: true });
    void queryClient.invalidateQueries({ queryKey: pageKeys.publicPage(site, page.slug) });
    // The public menu lists published page titles.
    void queryClient.invalidateQueries({ queryKey: siteKeys.public(site) });
    // Publishing adds a version, and unpublishing changes which one is live.
    void queryClient.invalidateQueries({ queryKey: pageKeys.revisions(site, page.slug) });
  };
}

export function useSaveDraft(site: string, slug: string) {
  const storePage = useStorePage(site);
  return useMutation({
    mutationFn: (draft: DraftInput) => saveDraft(site, slug, draft),
    onSuccess: storePage,
  });
}

export function usePublishPage(site: string, slug: string) {
  const storePage = useStorePage(site);
  return useMutation({
    mutationFn: () => publishPage(site, slug),
    onSuccess: storePage,
  });
}

export function useCreatePage(site: string) {
  const storePage = useStorePage(site);
  return useMutation({
    mutationFn: (input: { title: string; slug: string }) => createPage(site, input),
    onSuccess: storePage,
  });
}

export function useUnpublishPage(site: string, slug: string) {
  const storePage = useStorePage(site);
  return useMutation({
    mutationFn: () => unpublishPage(site, slug),
    onSuccess: storePage,
  });
}

export function useDeletePage(site: string, slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => deletePage(site, slug),
    onSuccess: () => {
      // Forget the page: a cached copy must not reopen in the editor.
      queryClient.setQueryData(pageKeys.adminPage(site, slug), null);
      queryClient.removeQueries({ queryKey: pageKeys.revisions(site, slug) });
      void queryClient.invalidateQueries({ queryKey: pageKeys.adminList(site), exact: true });
      void queryClient.invalidateQueries({ queryKey: siteKeys.public(site) });
    },
  });
}

/** Admin: the published versions of a page, newest first. */
export function useRevisions(site: string, slug: string) {
  return useQuery({
    queryKey: pageKeys.revisions(site, slug),
    queryFn: () => fetchRevisions(site, slug),
  });
}
