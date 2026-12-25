import type { EntryData, FieldDefinition } from "@/features/content-types/types";

/**
 * What the entry form holds while editing: text for every input (so a number
 * can be half-typed, e.g. "12."), and true/false for checkboxes.
 */
export type FormValues = Record<string, string | boolean>;

/** Stored entry data → form inputs. */
export function toFormValues(fields: FieldDefinition[], data: EntryData): FormValues {
  const values: FormValues = {};
  for (const field of fields) {
    const value = data[field.key];
    if (field.type === "boolean") values[field.key] = value === true;
    else values[field.key] = value === undefined ? "" : String(value);
  }
  return values;
}

/**
 * Form inputs → the data to send. Empty inputs are left out. A number that
 * can't be read is sent as text, so validation reports it instead of the
 * value silently disappearing.
 */
export function toEntryData(fields: FieldDefinition[], values: FormValues): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const field of fields) {
    const value = values[field.key];
    if (field.type === "boolean") {
      data[field.key] = value === true;
    } else if (typeof value === "string" && value.trim() !== "") {
      if (field.type === "number") {
        const number = Number(value);
        data[field.key] = Number.isFinite(number) ? number : value;
      } else {
        data[field.key] = value;
      }
    }
  }
  return data;
}
