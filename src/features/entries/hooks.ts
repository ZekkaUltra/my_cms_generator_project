import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { contentTypeKeys } from "@/features/content-types/hooks";
import { siteKeys } from "@/features/sites/hooks";
import {
  createEntry,
  deleteEntry,
  fetchEntries,
  fetchEntry,
  updateEntry,
  type EntryInput,
} from "./api";

export const entryKeys = {
  all: (site: string) => ["admin", site, "entries"] as const,
  list: (site: string, type: string) => ["admin", site, "entries", "type", type] as const,
  one: (site: string, id: string) => ["admin", site, "entries", "id", id] as const,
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

/** After any change: refresh entry lists and the entry counts of content types. */
function useRefresh(site: string) {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: entryKeys.all(site) });
    void queryClient.invalidateQueries({ queryKey: contentTypeKeys.all(site) });
    // Pages can show entries (the "list of entries" block).
    void queryClient.invalidateQueries({ queryKey: siteKeys.public(site) });
  };
}

export function useCreateEntry(site: string, type: string) {
  const refresh = useRefresh(site);
  return useMutation({
    mutationFn: (input: EntryInput) => createEntry(site, type, input),
    onSuccess: refresh,
  });
}

export function useUpdateEntry(site: string, id: string) {
  const refresh = useRefresh(site);
  return useMutation({
    mutationFn: (input: EntryInput & { updatedAt: string }) => updateEntry(site, id, input),
    onSuccess: refresh,
  });
}

export function useDeleteEntry(site: string, id: string) {
  const refresh = useRefresh(site);
  return useMutation({ mutationFn: () => deleteEntry(site, id), onSuccess: refresh });
}
