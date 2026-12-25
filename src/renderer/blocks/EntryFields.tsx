import { entryLayout } from "@/features/content-types/contentSchemas";
import type { EntryData, FieldDefinition } from "@/features/content-types/types";
import { isSafeImageUrl } from "../safeUrl";

/** How much of the main text a summary shows before "…". */
export const SUMMARY_LENGTH = 220;

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "long", timeZone: "UTC" });

/** Cuts text at a word boundary and adds "…" if it was longer than `max`. */
export function truncate(text: string, max: number): string {
  const clean = text.trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max / 2 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/** Plain text as paragraphs. React escapes it, so stored HTML can't run. */
function Paragraphs({ text }: { text: string }) {
  return (
    <>
      {text.split("\n\n").map((paragraph, i) => (
        <p key={i}>{paragraph}</p>
      ))}
    </>
  );
}

/** An image, only if its address is safe: stored data is never trusted. */
function SafeImage({ src, className }: { src: unknown; className?: string }) {
  if (typeof src !== "string" || !isSafeImageUrl(src)) return null;
  return (
    <img
      // `key`: a new address gets a fresh element, so a hidden one doesn't stay hidden.
      key={src}
      className={className}
      src={src}
      alt=""
      loading="lazy"
      // An address that doesn't lead to an image leaves no broken-image icon.
      onError={(e) => (e.currentTarget.hidden = true)}
    />
  );
}

function detailValue(field: FieldDefinition, value: string | number | boolean): string {
  if (field.type === "boolean") return value === true ? "Yes" : "No";
  if (field.type === "date") {
    const date = new Date(`${String(value)}T00:00:00Z`);
    return Number.isNaN(date.getTime()) ? String(value) : dateFormat.format(date);
  }
  return String(value);
}

interface EntryFieldsProps {
  fields: FieldDefinition[];
  data: EntryData;
  /** In a list: the main text is shortened, and other long texts and images are left out. */
  summary?: boolean;
}

/**
 * An entry laid out like an article: cover image, main text, then the other
 * fields. Which field is the cover and the main text comes from the content
 * type (see entryLayout). The title is left to the caller, as a heading.
 */
export function EntryFields({ fields, data, summary = false }: EntryFieldsProps) {
  const layout = entryLayout(fields);
  const special = new Set([layout.title, layout.cover, layout.body]);
  const body = layout.body ? data[layout.body.key] : undefined;

  const details: { label: string; value: string }[] = [];
  const sections: React.ReactNode[] = [];
  for (const field of fields) {
    const value = data[field.key];
    if (value === undefined || special.has(field)) continue;
    if (field.type === "richtext") {
      if (!summary) {
        sections.push(
          <section key={field.key}>
            <h2>{field.label}</h2>
            <Paragraphs text={String(value)} />
          </section>,
        );
      }
    } else if (field.type === "media") {
      if (!summary) sections.push(<SafeImage key={field.key} src={value} />);
    } else {
      details.push({ label: field.label, value: detailValue(field, value) });
    }
  }

  return (
    <>
      {layout.cover && <SafeImage className="entry-cover" src={data[layout.cover.key]} />}
      {typeof body === "string" &&
        (summary ? (
          <p>{truncate(body, SUMMARY_LENGTH)}</p>
        ) : (
          <div className="entry-body">
            <Paragraphs text={body} />
          </div>
        ))}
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
      {sections}
    </>
  );
}
