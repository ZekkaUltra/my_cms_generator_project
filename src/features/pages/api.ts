import { ApiError, apiClient } from "@/shared/lib/apiClient";
import type { Block } from "@/renderer/types";
import type { AdminPage, Page } from "./types";

/**
 * Data access for pages. Components never call this directly; they use the
 * hooks in `hooks/usePages.ts`. Endpoints live in the `api/` folder.
 */

/** Returns `null` instead of throwing when the API answers 404. */
async function nullIfNotFound<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

const pagePath = (slug: string) => `/admin/pages/${encodeURIComponent(slug)}`;

/** Public: published version of a page, or `null` if there is none. */
export function fetchPublishedPage(slug: string): Promise<Page | null> {
  return nullIfNotFound(apiClient<Page>(`/pages/${encodeURIComponent(slug)}`));
}

/** Admin: all pages, drafts included. */
export function fetchPages(): Promise<AdminPage[]> {
  return apiClient<AdminPage[]>("/admin/pages");
}

/** Admin: one page with its draft content, or `null` if it doesn't exist. */
export function fetchDraftPage(slug: string): Promise<AdminPage | null> {
  return nullIfNotFound(apiClient<AdminPage>(pagePath(slug)));
}

export interface DraftInput {
  title: string;
  blocks: Block[];
  /** `updatedAt` of the version being edited (409 if it changed meanwhile). */
  updatedAt: string;
}

export function saveDraft(slug: string, draft: DraftInput): Promise<AdminPage> {
  return apiClient<AdminPage>(pagePath(slug), {
    method: "PUT",
    body: JSON.stringify(draft),
  });
}

export function publishPage(slug: string): Promise<AdminPage> {
  return apiClient<AdminPage>(`${pagePath(slug)}/publish`, { method: "POST" });
}

export function createPage(input: { title: string; slug: string }): Promise<AdminPage> {
  return apiClient<AdminPage>("/admin/pages", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
