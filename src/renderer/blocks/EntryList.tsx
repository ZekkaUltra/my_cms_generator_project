import { useInfiniteQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import { entryTitle } from "@/features/content-types/contentSchemas";
import type { PublicEntryList } from "@/features/content-types/types";
import { ApiError, apiClient } from "@/shared/lib/apiClient";
import { entryPath } from "@/shared/lib/paths";
import type { EntriesProps } from "../types";
import { EntryFields } from "./EntryFields";

/**
 * Query key. It starts with ["public", site] like the other public data, so
 * publishing a page or changing an entry refreshes it too.
 */
export const entryListKey = (site: string, contentType: string, limit: number) =>
  ["public", site, "entries", contentType, limit] as const;

/** A batch of published entries, or null if the content type doesn't exist (anymore). */
async function fetchEntryList(
  site: string,
  contentType: string,
  limit: number,
  offset: number,
): Promise<PublicEntryList | null> {
  const query = new URLSearchParams({
    type: contentType,
    limit: String(limit),
    offset: String(offset),
    include: "fields",
  });
  try {
    return await apiClient<PublicEntryList>(`/sites/${encodeURIComponent(site)}/entries?${query}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/**
 * Block: the latest published entries of a content type, e.g. articles. Each
 * one is summarized and links to its own page; "Show more" loads the next ones.
 *
 * Unlike the other blocks it loads data: the entries of the site in the URL
 * (`:site`), which is there both on the public site and in the editor's
 * preview. Only published entries are shown, in the preview too.
 */
export function EntryList({ contentType, limit, heading }: EntriesProps) {
  const { site = "" } = useParams();
  // While the editor's fields are incomplete (no type, limit being typed),
  // there is nothing to load yet.
  const enabled = site !== "" && contentType !== "" && Number.isInteger(limit) && limit >= 1;
  const { data, isPending, isError, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      queryKey: entryListKey(site, contentType, limit),
      queryFn: ({ pageParam }) => fetchEntryList(site, contentType, limit, pageParam),
      initialPageParam: 0,
      // The next batch starts after the entries loaded so far, while some remain.
      getNextPageParam: (last, pages) => {
        const loaded = pages.reduce((count, page) => count + (page?.entries.length ?? 0), 0);
        return last && last.entries.length > 0 && loaded < last.total ? loaded : undefined;
      },
      enabled,
    });

  const first = data?.pages[0];
  const entries = data?.pages.flatMap((page) => page?.entries ?? []) ?? [];

  let body;
  if (!enabled) {
    body = <p className="muted">Choose a content type and a number of entries to show.</p>;
  } else if (isPending) body = <p className="muted">Loading…</p>;
  else if (isError) body = <p className="muted">This content could not be loaded.</p>;
  // The content type was deleted after the block was added: show nothing.
  else if (!first) return null;
  else if (entries.length === 0) body = <p className="muted">Nothing published here yet.</p>;
  else {
    const { fields } = first.contentType;
    body = (
      <>
        <ul className="entry-list">
          {entries.map((entry) => {
            const title = entryTitle(fields, entry.data);
            const to = entryPath(site, contentType, entry.id);
            return (
              <li key={entry.id}>
                <article className="entry-card">
                  <h3>
                    <Link to={to}>{title}</Link>
                  </h3>
                  <EntryFields fields={fields} data={entry.data} summary />
                  <p className="entry-more">
                    <Link to={to} aria-label={`Read more: ${title}`}>
                      Read more →
                    </Link>
                  </p>
                </article>
              </li>
            );
          })}
        </ul>
        {hasNextPage && (
          <p className="entry-list-more">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void fetchNextPage()}
              disabled={isFetchingNextPage}
            >
              {isFetchingNextPage ? "Loading…" : "Show more"}
            </button>
          </p>
        )}
      </>
    );
  }

  return (
    <section className="block-entries">
      {heading && <h2>{heading}</h2>}
      {body}
    </section>
  );
}
