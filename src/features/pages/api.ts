import { apiClient, nullIfNotFound } from "@/shared/lib/apiClient";
import type { Block } from "@/renderer/types";
import type { AdminPage, Page } from "./types";

/**
 * Data access for pages. Components never call this directly; they use the
 * hooks in `hooks/usePages.ts`. Endpoints live in the `api/` folder.
 */

const pagesPath = (site: string) => `/admin/sites/${encodeURIComponent(site)}/pages`;
const pagePath = (site: string, slug: string) =>
  `${pagesPath(site)}/${encodeURIComponent(slug)}`;

/** Public: published version of a page, or `null` if there is none. */
export function fetchPublishedPage(site: string, slug: string): Promise<Page | null> {
  return nullIfNotFound(
    apiClient<Page>(`/sites/${encodeURIComponent(site)}/pages/${encodeURIComponent(slug)}`),
  );
}

/** Admin: all pages, drafts included. */
export function fetchPages(site: string): Promise<AdminPage[]> {
  return apiClient<AdminPage[]>(pagesPath(site));
}

/** Admin: one page with its draft content, or `null` if it doesn't exist. */
export function fetchDraftPage(site: string, slug: string): Promise<AdminPage | null> {
  return nullIfNotFound(apiClient<AdminPage>(pagePath(site, slug)));
}

export interface DraftInput {
  title: string;
  blocks: Block[];
  /** `updatedAt` of the version being edited (409 if it changed meanwhile). */
  updatedAt: string;
}

export function saveDraft(site: string, slug: string, draft: DraftInput): Promise<AdminPage> {
  return apiClient<AdminPage>(pagePath(site, slug), {
    method: "PUT",
    body: JSON.stringify(draft),
  });
}

export function publishPage(site: string, slug: string): Promise<AdminPage> {
  return apiClient<AdminPage>(`${pagePath(site, slug)}/publish`, { method: "POST" });
}

export function createPage(
  site: string,
  input: { title: string; slug: string },
): Promise<AdminPage> {
  return apiClient<AdminPage>(pagesPath(site), {
    method: "POST",
    body: JSON.stringify(input),
  });
}
