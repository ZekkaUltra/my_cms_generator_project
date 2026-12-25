import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import { entryTitle } from "@/features/content-types/contentSchemas";
import type { PublicEntryDetail } from "@/features/content-types/types";
import { useSiteParam } from "@/features/sites/hooks";
import { EntryFields } from "@/renderer/blocks/EntryFields";
import { apiClient, nullIfNotFound } from "@/shared/lib/apiClient";
import { sitePath } from "@/shared/lib/paths";
import { NotFound } from "@/shared/ui/NotFound";

/** One published entry with its fields, or null if there is none with this id. */
function fetchPublicEntry(site: string, id: string): Promise<PublicEntryDetail | null> {
  const query = new URLSearchParams({ id, include: "fields" });
  return nullIfNotFound(
    apiClient<PublicEntryDetail>(`/sites/${encodeURIComponent(site)}/entries?${query}`),
  );
}

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "long" });

/** Public page of one entry: `/sites/:site/:type/:id`. */
export function PublicEntryPage() {
  const site = useSiteParam();
  const { type = "", id = "" } = useParams();
  const { data, isPending, isError } = useQuery({
    // Starts with ["public", site], so changing the entry in the admin refreshes it.
    queryKey: ["public", site, "entry", id],
    queryFn: () => fetchPublicEntry(site, id),
  });

  if (isPending) return <p className="muted">Loading…</p>;
  if (isError) return <p>Could not load this page.</p>;
  // Unknown, unpublished, or reached through another content type's address.
  if (!data || data.entry.type !== type) return <NotFound />;

  const { contentType, entry } = data;
  return (
    <article className="entry-page">
      <p className="muted">
        {contentType.name} · {dateFormat.format(new Date(entry.publishedAt))}
      </p>
      <h1>{entryTitle(contentType.fields, entry.data)}</h1>
      <EntryFields fields={contentType.fields} data={entry.data} />
      <p>
        <Link to={sitePath(site)}>← Back to the home page</Link>
      </p>
    </article>
  );
}
