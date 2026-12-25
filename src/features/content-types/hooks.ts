import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createContentType,
  deleteContentType,
  fetchContentType,
  fetchContentTypes,
  updateContentType,
  type ContentTypeInput,
} from "./api";

export const contentTypeKeys = {
  all: (site: string) => ["admin", site, "content-types"] as const,
  one: (site: string, key: string) => ["admin", site, "content-types", key] as const,
};

export function useContentTypes(site: string) {
  return useQuery({
    queryKey: contentTypeKeys.all(site),
    queryFn: () => fetchContentTypes(site),
  });
}

export function useContentType(site: string, key: string) {
  return useQuery({
    queryKey: contentTypeKeys.one(site, key),
    queryFn: () => fetchContentType(site, key),
  });
}

/** After any change: refresh the list and every cached content type of the site. */
function useRefresh(site: string) {
  const queryClient = useQueryClient();
  return () => {
    // Pages can show entries (the "list of entries" block), laid out from the type's fields.
    void queryClient.invalidateQueries({ queryKey: ["public", site] });
    return queryClient.invalidateQueries({ queryKey: contentTypeKeys.all(site) });
  };
}

export function useCreateContentType(site: string) {
  const refresh = useRefresh(site);
  return useMutation({
    mutationFn: (input: ContentTypeInput & { key: string }) => createContentType(site, input),
    onSuccess: refresh,
  });
}

export function useUpdateContentType(site: string, key: string) {
  const refresh = useRefresh(site);
  return useMutation({
    mutationFn: (input: ContentTypeInput) => updateContentType(site, key, input),
    onSuccess: refresh,
  });
}

export function useDeleteContentType(site: string, key: string) {
  const refresh = useRefresh(site);
  return useMutation({ mutationFn: () => deleteContentType(site, key), onSuccess: refresh });
}
