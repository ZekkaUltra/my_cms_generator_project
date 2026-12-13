import { ApiError, apiClient } from "@/shared/lib/apiClient";
import type { Page } from "./types";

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

/** Public: published version of a page, or `null` if there is none. */
export function fetchPublishedPage(slug: string): Promise<Page | null> {
  return nullIfNotFound(
    apiClient<Page>(`/pages/${encodeURIComponent(slug)}`),
  );
}

/** Admin: all pages, drafts included. */
export function fetchPages(): Promise<Page[]> {
  return apiClient<Page[]>("/admin/pages");
}

/** Admin: one page with its draft content, or `null` if it doesn't exist. */
export function fetchDraftPage(slug: string): Promise<Page | null> {
  return nullIfNotFound(
    apiClient<Page>(`/admin/pages/${encodeURIComponent(slug)}`),
  );
}
