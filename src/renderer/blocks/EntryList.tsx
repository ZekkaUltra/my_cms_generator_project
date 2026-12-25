import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { entryTitle } from "@/features/content-types/contentSchemas";
import type {
  EntryData,
  FieldDefinition,
  PublicEntryList,
} from "@/features/content-types/types";
import { ApiError, apiClient } from "@/shared/lib/apiClient";
import { isSafeImageUrl } from "../safeUrl";
import type { EntriesProps } from "../types";

/**
 * Query key. It starts with ["public", site] like the other public data, so
 * publishing a page or changing an entry refreshes it too.
 */
export const entryListKey = (site: string, contentType: string, limit: number) =>
  ["public", site, "entries", contentType, limit] as const;

/** The published entries, or null if the content type doesn't exist (anymore). */
async function fetchEntryList(
  site: string,
  contentType: string,
  limit: number,
): Promise<PublicEntryList | null> {
  const query = new URLSearchParams({ type: contentType, limit: String(limit), include: "fields" });
  try {
    return await apiClient<PublicEntryList>(`/sites/${encodeURIComponent(site)}/entries?${query}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/**
 * Block: the latest published entries of a content type, e.g. articles.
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
  const { data, isPending, isError } = useQuery({
    queryKey: entryListKey(site, contentType, limit),
    queryFn: () => fetchEntryList(site, contentType, limit),
    enabled,
  });

  let body;
  if (!enabled) {
    body = <p className="muted">Choose a content type and a number of entries to show.</p>;
  }
  else if (isPending) body = <p className="muted">Loading…</p>;
  else if (isError) body = <p className="muted">This content could not be loaded.</p>;
  // The content type was deleted after the block was added: show nothing.
  else if (!data) return null;
  else if (data.entries.length === 0) body = <p className="muted">Nothing published here yet.</p>;
  else {
    body = (
      <ul className="entry-list">
        {data.entries.map((entry) => (
          <li key={entry.id}>
            <EntryCard fields={data.contentType.fields} data={entry.data} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section className="block-entries">
      {heading && <h2>{heading}</h2>}
      {body}
    </section>
  );
}

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "long", timeZone: "UTC" });

/** One entry: its first text field as title, then the other fields in order. */
function EntryCard({ fields, data }: { fields: FieldDefinition[]; data: EntryData }) {
  const titleField = fields.find((f) => f.type === "text" && typeof data[f.key] === "string");
  const details: { label: string; value: string }[] = [];
  const content: React.ReactNode[] = [];

  for (const field of fields) {
    const value = data[field.key];
    if (value === undefined || field === titleField) continue;

    switch (field.type) {
      case "media":
        // Checked again here: never trust that stored data is still valid.
        if (typeof value === "string" && isSafeImageUrl(value)) {
          content.push(<img key={field.key} src={value} alt="" loading="lazy" />);
        }
        break;
      case "richtext":
        // Plain text: React escapes it, so stored HTML can't run.
        String(value)
          .split("\n\n")
          .forEach((paragraph, i) => content.push(<p key={`${field.key}-${i}`}>{paragraph}</p>));
        break;
      case "text":
        content.push(<p key={field.key}>{String(value)}</p>);
        break;
      case "boolean":
        details.push({ label: field.label, value: value === true ? "Yes" : "No" });
        break;
      case "date": {
        const date = new Date(`${String(value)}T00:00:00Z`);
        details.push({
          label: field.label,
          value: Number.isNaN(date.getTime()) ? String(value) : dateFormat.format(date),
        });
        break;
      }
      default:
        details.push({ label: field.label, value: String(value) });
    }
  }

  return (
    <article className="entry-card">
      <h3>{entryTitle(fields, data)}</h3>
      {content}
      {details.length > 0 && (
        <dl>
          {details.map((detail) => (
            <div key={detail.label}>
              <dt>{detail.label}</dt>
              <dd>{detail.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </article>
  );
}
