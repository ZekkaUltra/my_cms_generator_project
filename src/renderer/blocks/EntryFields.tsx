import type { EntryData, FieldDefinition } from "@/features/content-types/types";
import { isSafeImageUrl } from "../safeUrl";

/** How much long text a summary shows before "…". */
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

/** The field shown as an entry's title: its first text field with a value. */
export function titleField(fields: FieldDefinition[], data: EntryData) {
  return fields.find((f) => f.type === "text" && typeof data[f.key] === "string");
}

interface EntryFieldsProps {
  fields: FieldDefinition[];
  data: EntryData;
  /** In a list: long text is shortened to its beginning. */
  summary?: boolean;
}

/**
 * An entry's fields, in order, each shown according to its type. The title
 * field is left out: the caller shows it as a heading.
 */
export function EntryFields({ fields, data, summary = false }: EntryFieldsProps) {
  const title = titleField(fields, data);
  const details: { label: string; value: string }[] = [];
  const content: React.ReactNode[] = [];

  for (const field of fields) {
    const value = data[field.key];
    if (value === undefined || field === title) continue;

    switch (field.type) {
      case "media":
        // Checked again here: never trust that stored data is still valid.
        if (typeof value === "string" && isSafeImageUrl(value)) {
          content.push(<img key={field.key} src={value} alt="" loading="lazy" />);
        }
        break;
      case "richtext":
        // Plain text: React escapes it, so stored HTML can't run.
        if (summary) {
          content.push(<p key={field.key}>{truncate(String(value), SUMMARY_LENGTH)}</p>);
        } else {
          String(value)
            .split("\n\n")
            .forEach((paragraph, i) => content.push(<p key={`${field.key}-${i}`}>{paragraph}</p>));
        }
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
    <>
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
    </>
  );
}
