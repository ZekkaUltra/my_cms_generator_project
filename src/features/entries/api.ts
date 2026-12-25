import type {
  Entry,
  EntryData,
  EntryRevision,
  EntryRevisionSummary,
} from "@/features/content-types/types";
import { apiClient, nullIfNotFound } from "@/shared/lib/apiClient";

const base = (site: string) => `/admin/sites/${encodeURIComponent(site)}/entries`;
const byType = (site: string, type: string) => `${base(site)}?type=${encodeURIComponent(type)}`;
const byId = (site: string, id: string) => `${base(site)}?id=${encodeURIComponent(id)}`;

/** Every entry of a content type, drafts included. */
export function fetchEntries(site: string, type: string): Promise<Entry[]> {
  return apiClient<Entry[]>(byType(site, type));
}

/** One entry with its draft, or `null` if it doesn't exist. */
export function fetchEntry(site: string, id: string): Promise<Entry | null> {
  return nullIfNotFound(apiClient<Entry>(byId(site, id)));
}

/** Creates a draft. */
export function createEntry(site: string, type: string, data: EntryData): Promise<Entry> {
  return apiClient<Entry>(byType(site, type), { method: "POST", body: JSON.stringify({ data }) });
}

/** Saves the draft. `updatedAt` is the version being edited (409 if it changed meanwhile). */
export function saveEntryDraft(
  site: string,
  id: string,
  input: { data: EntryData; updatedAt: string },
): Promise<Entry> {
  return apiClient<Entry>(byId(site, id), { method: "PUT", body: JSON.stringify(input) });
}

/** Makes the saved draft the version visitors see. */
export function publishEntry(site: string, id: string): Promise<Entry> {
  return apiClient<Entry>(`${byId(site, id)}&action=publish`, { method: "POST" });
}

/** Takes the entry offline. The draft and the version history are kept. */
export function unpublishEntry(site: string, id: string): Promise<Entry> {
  return apiClient<Entry>(`${byId(site, id)}&action=unpublish`, { method: "POST" });
}

export function deleteEntry(site: string, id: string): Promise<void> {
  return apiClient<void>(byId(site, id), { method: "DELETE" });
}

/** The versions of an entry that were published, newest first. */
export function fetchEntryRevisions(site: string, id: string): Promise<EntryRevisionSummary[]> {
  return apiClient<EntryRevisionSummary[]>(`${byId(site, id)}&revisions=1`);
}

/** One published version with its content. */
export function fetchEntryRevision(
  site: string,
  id: string,
  revisionId: string,
): Promise<EntryRevision> {
  return apiClient<EntryRevision>(`${byId(site, id)}&revision=${encodeURIComponent(revisionId)}`);
}
