import { apiClient, nullIfNotFound } from "@/shared/lib/apiClient";
import type { Block } from "@/renderer/types";
import type { AdminPage, Page, PageRevision, PageRevisionSummary } from "./types";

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
  return apiClient<AdminPage>(pagePath(site, slug), { method: "POST" });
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

/** Takes the page offline. The draft and the version history are kept. */
export function unpublishPage(site: string, slug: string): Promise<AdminPage> {
  return apiClient<AdminPage>(`${pagePath(site, slug)}?action=unpublish`, { method: "POST" });
}

/** Deletes the page and its version history for good. */
export function deletePage(site: string, slug: string): Promise<void> {
  return apiClient<void>(pagePath(site, slug), { method: "DELETE" });
}

/** The versions of a page that were published, newest first. */
export function fetchRevisions(site: string, slug: string): Promise<PageRevisionSummary[]> {
  return apiClient<PageRevisionSummary[]>(`${pagePath(site, slug)}?revisions=1`);
}

/** One published version with its content. */
export function fetchRevision(site: string, slug: string, id: string): Promise<PageRevision> {
  return apiClient<PageRevision>(`${pagePath(site, slug)}?revision=${encodeURIComponent(id)}`);
}
