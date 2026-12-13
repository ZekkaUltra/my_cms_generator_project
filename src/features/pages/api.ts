import { mockPages } from "./mockData";
import type { Page } from "./types";

/**
 * Data access for pages. Components never call this directly; they use the
 * hooks in `hooks/usePages.ts`.
 *
 * For now this returns mock data. When the backend is ready, replace each
 * body with a call to the shared client, e.g.:
 *
 *   import { apiClient } from "@/shared/lib/apiClient";
 *   export const fetchPages = () => apiClient<Page[]>("/pages");
 */

const fakeDelay = () => new Promise((resolve) => setTimeout(resolve, 200));

export async function fetchPages(): Promise<Page[]> {
  await fakeDelay();
  return mockPages;
}

/** Returns `null` when no page has this slug. */
export async function fetchPageBySlug(slug: string): Promise<Page | null> {
  await fakeDelay();
  return mockPages.find((page) => page.slug === slug) ?? null;
}
