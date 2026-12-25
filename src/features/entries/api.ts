import type { Entry, EntryData } from "@/features/content-types/types";
import { apiClient, nullIfNotFound } from "@/shared/lib/apiClient";

const base = (site: string) => `/admin/sites/${encodeURIComponent(site)}/entries`;
const byType = (site: string, type: string) => `${base(site)}?type=${encodeURIComponent(type)}`;
const byId = (site: string, id: string) => `${base(site)}?id=${encodeURIComponent(id)}`;

/** Every entry of a content type, drafts included. */
export function fetchEntries(site: string, type: string): Promise<Entry[]> {
  return apiClient<Entry[]>(byType(site, type));
}

/** One entry, or `null` if it doesn't exist. */
export function fetchEntry(site: string, id: string): Promise<Entry | null> {
  return nullIfNotFound(apiClient<Entry>(byId(site, id)));
}

export interface EntryInput {
  data: EntryData;
  status: Entry["status"];
}

export function createEntry(site: string, type: string, input: EntryInput): Promise<Entry> {
  return apiClient<Entry>(byType(site, type), { method: "POST", body: JSON.stringify(input) });
}

/** `updatedAt` is the version being edited (409 if it changed meanwhile). */
export function updateEntry(
  site: string,
  id: string,
  input: EntryInput & { updatedAt: string },
): Promise<Entry> {
  return apiClient<Entry>(byId(site, id), { method: "PUT", body: JSON.stringify(input) });
}

export function deleteEntry(site: string, id: string): Promise<void> {
  return apiClient<void>(byId(site, id), { method: "DELETE" });
}
