// Validation rules for content types and entries, shared by the browser
// (quick feedback) and the API (the real check). The server imports this
// file, so keep relative imports ending in ".js" and don't use the "@/" alias.
import { z } from "zod";
import { SAFE_IMAGE_URL } from "../../renderer/safeUrl.js";
import { slugify } from "../../renderer/blockSchemas.js";
import {
  FIELD_ROLES,
  FIELD_TYPES,
  fieldRoleLabels,
  roleFieldType,
  type EntryData,
  type FieldDefinition,
} from "./types.js";

export const MAX_FIELDS = 50;
const TEXT_MAX = 500;
const LONG_TEXT_MAX = 50_000;

/** Field keys become JSON property names: letters, numbers and underscores. */
const fieldKeySchema = z
  .string()
  .trim()
  .min(1, "Field key is required")
  .max(50)
  .regex(/^[a-z][a-zA-Z0-9_]*$/, "Field key: start with a lowercase letter, then letters, numbers or _");

export const fieldSchema = z.object({
  key: fieldKeySchema,
  label: z.string().trim().min(1, "Field label is required").max(100),
  type: z.enum(FIELD_TYPES),
  required: z.boolean(),
  role: z.enum(FIELD_ROLES).optional(),
});

const fieldsSchema = z
  .array(fieldSchema)
  .min(1, "Add at least one field")
  .max(MAX_FIELDS, `A content type can have at most ${MAX_FIELDS} fields`)
  .superRefine((fields, ctx) => {
    const seen = new Set<string>();
    fields.forEach((field, index) => {
      if (seen.has(field.key)) {
        ctx.addIssue({
          code: "custom",
          path: [index, "key"],
          message: `Two fields have the key "${field.key}"`,
        });
      }
      seen.add(field.key);
    });

    // A role needs the right kind of field, and only one field can have it.
    const roles = new Set<string>();
    fields.forEach((field, index) => {
      if (!field.role) return;
      const label = fieldRoleLabels[field.role];
      if (field.type !== roleFieldType[field.role]) {
        ctx.addIssue({
          code: "custom",
          path: [index, "role"],
          message: `“${label}” needs a field of another type`,
        });
      }
      if (roles.has(field.role)) {
        ctx.addIssue({
          code: "custom",
          path: [index, "role"],
          message: `Only one field can be the ${label.toLowerCase()}`,
        });
      }
      roles.add(field.role);
    });
  });

export const contentTypeKeySchema = z
  .string()
  .trim()
  .min(1, "Key is required")
  .max(50)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Key: use lowercase letters, numbers and dashes, e.g. blog-post")
  // "new" is the admin URL of the "new content type" screen.
  .refine((key) => key !== "new", 'The key "new" is reserved');

/** Body of "create content type". */
export const newContentTypeSchema = z.object({
  key: contentTypeKeySchema,
  name: z.string().trim().min(1, "Name is required").max(100),
  fields: fieldsSchema,
  /** Whether the public site lists this type's entries on a page of its own. */
  listed: z.boolean().default(true),
});

/** Body of "update content type": the key can't change. */
export const contentTypeUpdateSchema = newContentTypeSchema.omit({ key: true });

/** "Blog post" → "blog-post" */
export function contentTypeKeyFromName(name: string): string {
  return slugify(name).slice(0, 50).replace(/-+$/, "");
}

/** "Cover image" → "coverImage" */
export function fieldKeyFromLabel(label: string): string {
  const words = slugify(label).split("-").filter(Boolean);
  const key = words
    .map((word, i) => (i === 0 ? word : word[0].toUpperCase() + word.slice(1)))
    .join("")
    .slice(0, 50);
  // A key must start with a letter.
  return /^[a-z]/.test(key) ? key : key ? `field${key}` : "";
}

function valueSchema(field: FieldDefinition): z.ZodType {
  const label = field.label;
  switch (field.type) {
    case "text":
      return z.string().trim().max(TEXT_MAX, `${label}: at most ${TEXT_MAX} characters`);
    case "richtext":
      return z.string().max(LONG_TEXT_MAX, `${label}: at most ${LONG_TEXT_MAX} characters`);
    case "number":
      return z.number(`${label} must be a number`);
    case "boolean":
      return z.boolean(`${label} must be yes or no`);
    case "date":
      return z.iso.date(`${label} must be a date`);
    case "media":
      // Same rule as block images: the URL can end up in CSS or an <img>.
      return z
        .string()
        .trim()
        .max(2000)
        .regex(SAFE_IMAGE_URL, `${label} must start with https:// or /, without spaces or quotes`);
  }
}

/** True for values that mean "nothing entered". */
function isEmpty(value: unknown): boolean {
  return value === undefined || value === null || (typeof value === "string" && value.trim() === "");
}

export type EntryValidation =
  | { success: true; data: EntryData }
  | { success: false; error: string };

/**
 * Checks an entry's data against its content type's fields and returns a
 * clean copy: only known fields, empty values left out.
 *
 * Required fields are only enforced when `enforceRequired` is true (when
 * publishing), so an unfinished entry can be saved as a draft.
 */
export function validateEntryData(
  fields: FieldDefinition[],
  input: unknown,
  enforceRequired: boolean,
): EntryValidation {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { success: false, error: "Entry data must be an object" };
  }
  const source = input as Record<string, unknown>;
  const data: EntryData = {};

  for (const field of fields) {
    const value = source[field.key];
    if (isEmpty(value)) {
      if (field.required && enforceRequired) {
        return { success: false, error: `${field.label} is required` };
      }
      continue;
    }
    const result = valueSchema(field).safeParse(value);
    if (!result.success) {
      return { success: false, error: result.error.issues[0]?.message ?? `${field.label} is invalid` };
    }
    data[field.key] = result.data as EntryData[string];
  }
  return { success: true, data };
}

/** Which fields play the title, cover image and main text of an entry. */
export interface EntryLayout {
  title?: FieldDefinition;
  cover?: FieldDefinition;
  body?: FieldDefinition;
}

/**
 * The fields to use as title, cover image and main text. A field given the
 * role wins; otherwise the first field of the right type is used, so content
 * types without any role still display sensibly.
 */
export function entryLayout(fields: FieldDefinition[]): EntryLayout {
  const pick = (role: keyof EntryLayout) =>
    fields.find((f) => f.role === role && f.type === roleFieldType[role]) ??
    fields.find((f) => f.type === roleFieldType[role]);
  return { title: pick("title"), cover: pick("cover"), body: pick("body") };
}

/** The text to show for an entry in lists and as its page's heading. */
export function entryTitle(fields: FieldDefinition[], data: EntryData): string {
  const field = entryLayout(fields).title;
  const value = field ? data[field.key] : undefined;
  return (typeof value === "string" && value.trim()) || "Untitled";
}
