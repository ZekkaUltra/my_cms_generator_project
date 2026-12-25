import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { contentTypeKeys } from "@/features/content-types/hooks";
import type { Entry, EntryData } from "@/features/content-types/types";
import { siteKeys } from "@/features/sites/hooks";
import {
  createEntry,
  deleteEntry,
  fetchEntries,
  fetchEntry,
  fetchEntryRevisions,
  publishEntry,
  saveEntryDraft,
  unpublishEntry,
} from "./api";

export const entryKeys = {
  all: (site: string) => ["admin", site, "entries"] as const,
  list: (site: string, type: string) => ["admin", site, "entries", "type", type] as const,
  one: (site: string, id: string) => ["admin", site, "entries", "id", id] as const,
  revisions: (site: string, id: string) => ["admin", site, "entries", "revisions", id] as const,
};

export function useEntries(site: string, type: string) {
  return useQuery({
    queryKey: entryKeys.list(site, type),
    queryFn: () => fetchEntries(site, type),
  });
}

/** Pass `undefined` for an entry that doesn't exist yet: nothing is fetched. */
export function useEntry(site: string, id: string | undefined) {
  return useQuery({
    queryKey: entryKeys.one(site, id ?? ""),
    queryFn: () => fetchEntry(site, id!),
    enabled: !!id,
  });
}

/** The published versions of an entry, newest first. */
export function useEntryRevisions(site: string, id: string | undefined) {
  return useQuery({
    queryKey: entryKeys.revisions(site, id ?? ""),
    queryFn: () => fetchEntryRevisions(site, id!),
    enabled: !!id,
  });
}

/**
 * After any change: refresh entry lists, histories, the entry counts of
 * content types, and public pages (they can list entries).
 */
function useRefresh(site: string) {
  const queryClient = useQueryClient();
  return (entry?: Entry) => {
    // The editor holds the entry it just got back: store it before refreshing.
    if (entry) queryClient.setQueryData(entryKeys.one(site, entry.id), entry);
    void queryClient.invalidateQueries({ queryKey: entryKeys.all(site) });
    void queryClient.invalidateQueries({ queryKey: contentTypeKeys.all(site) });
    void queryClient.invalidateQueries({ queryKey: siteKeys.public(site) });
  };
}

export function useCreateEntry(site: string, type: string) {
  const refresh = useRefresh(site);
  return useMutation({
    mutationFn: (data: EntryData) => createEntry(site, type, data),
    onSuccess: refresh,
  });
}

export function useSaveEntryDraft(site: string, id: string) {
  const refresh = useRefresh(site);
  return useMutation({
    mutationFn: (input: { data: EntryData; updatedAt: string }) => saveEntryDraft(site, id, input),
    onSuccess: refresh,
  });
}

/** Takes the id when called, so a new entry can be published right after it is created. */
export function usePublishEntry(site: string) {
  const refresh = useRefresh(site);
  return useMutation({
    mutationFn: (id: string) => publishEntry(site, id),
    onSuccess: refresh,
  });
}

export function useUnpublishEntry(site: string, id: string) {
  const refresh = useRefresh(site);
  return useMutation({ mutationFn: () => unpublishEntry(site, id), onSuccess: refresh });
}

export function useDeleteEntry(site: string, id: string) {
  const refresh = useRefresh(site);
  return useMutation({ mutationFn: () => deleteEntry(site, id), onSuccess: () => refresh() });
}
