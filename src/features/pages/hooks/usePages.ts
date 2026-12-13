import { useQuery } from "@tanstack/react-query";
import { fetchPageBySlug, fetchPages } from "../api";

/** Query keys in one place so caching and invalidation stay consistent. */
export const pageKeys = {
  all: ["pages"] as const,
  bySlug: (slug: string) => ["pages", slug] as const,
};

export function usePages() {
  return useQuery({ queryKey: pageKeys.all, queryFn: fetchPages });
}

export function usePage(slug: string) {
  return useQuery({
    queryKey: pageKeys.bySlug(slug),
    queryFn: () => fetchPageBySlug(slug),
  });
}
