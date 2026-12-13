import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createPage,
  fetchDraftPage,
  fetchPages,
  fetchPublishedPage,
  publishPage,
  saveDraft,
  type DraftInput,
} from "../api";
import type { AdminPage } from "../types";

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

/** After a save/publish: store the fresh page and refresh lists that show it. */
function useStorePage() {
  const queryClient = useQueryClient();
  return (page: AdminPage) => {
    queryClient.setQueryData(pageKeys.adminPage(page.slug), page);
    void queryClient.invalidateQueries({ queryKey: pageKeys.adminList, exact: true });
    void queryClient.invalidateQueries({ queryKey: pageKeys.publicPage(page.slug) });
  };
}

export function useSaveDraft(slug: string) {
  const storePage = useStorePage();
  return useMutation({
    mutationFn: (draft: DraftInput) => saveDraft(slug, draft),
    onSuccess: storePage,
  });
}

export function usePublishPage(slug: string) {
  const storePage = useStorePage();
  return useMutation({
    mutationFn: () => publishPage(slug),
    onSuccess: storePage,
  });
}

export function useCreatePage() {
  const storePage = useStorePage();
  return useMutation({ mutationFn: createPage, onSuccess: storePage });
}
