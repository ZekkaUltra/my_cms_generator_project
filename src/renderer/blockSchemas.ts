/**
 * Validation rules for page content, shared by the editor (browser) and the
 * API (server). The server is what actually protects the data: never trust
 * that the browser validated anything.
 *
 * Keep this file free of `@/` imports: server code imports it too.
 */
import { z } from "zod";
import { SAFE_IMAGE_URL } from "./safeUrl.js";
import type { Block } from "./types";

/** Optional text: empty strings become `undefined`, so they aren't stored. */
const optionalText = (max: number) =>
  z
    .string()
    .max(max)
    .optional()
    .transform((value) => (value?.trim() ? value : undefined));

/** See safeUrl.ts for why image URLs are restricted. */
const imageUrl = z
  .string()
  .max(2000)
  .regex(SAFE_IMAGE_URL, "Must start with https:// or /")
  .optional()
  .or(z.literal("").transform(() => undefined));

export const heroPropsSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  subtitle: optionalText(500),
  imageUrl,
});

export const textPropsSchema = z.object({
  content: z.string().trim().min(1, "Text can't be empty").max(20_000),
});

export const ENTRIES_BLOCK_MAX = 50;

export const entriesPropsSchema = z.object({
  // Same shape as a content type key (see contentSchemas.ts).
  contentType: z
    .string()
    .min(1, "Choose a content type")
    .max(50)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Choose a content type"),
  limit: z
    .number("Number of entries must be a number")
    .int("Number of entries must be a whole number")
    .min(1, "Show at least 1 entry")
    .max(ENTRIES_BLOCK_MAX, `Show at most ${ENTRIES_BLOCK_MAX} entries`),
  heading: optionalText(200),
});

const blockId = z.string().min(1).max(100);

export const blockSchema = z.discriminatedUnion("type", [
  z.object({ id: blockId, type: z.literal("hero"), props: heroPropsSchema }),
  z.object({ id: blockId, type: z.literal("text"), props: textPropsSchema }),
  z.object({ id: blockId, type: z.literal("entries"), props: entriesPropsSchema }),
]);

// Compile-time check: the schema must produce valid `Block`s. If you add a
// block type to types.ts but not here (or the shapes differ), this fails.
type _SchemaMatchesBlock = z.output<typeof blockSchema> extends Block ? true : never;
const _check: _SchemaMatchesBlock = true;
void _check;

export const pageDraftSchema = z.object({
  title: z.string().trim().min(1, "Page title is required").max(200),
  blocks: z.array(blockSchema).max(200, "A page can have at most 200 blocks"),
});

/** URLs that would clash with the app's own routes. */
const RESERVED_SLUGS = new Set(["admin", "api", "login", "logout", "assets"]);

export const slugSchema = z
  .string()
  .trim()
  .min(1, "URL is required")
  .max(100)
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Use lowercase letters, numbers and dashes, e.g. my-page",
  )
  .refine((slug) => !RESERVED_SLUGS.has(slug), "This URL is reserved");

export const newPageSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  slug: slugSchema,
});

/** "My First Page!" → "my-first-page" */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // é → e
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

/** First validation problem as a readable sentence, e.g. "Block 2: Title is required". */
export function describeIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "Invalid data";
  const [first, index] = issue.path;
  if (first === "blocks" && typeof index === "number") {
    return `Block ${index + 1}: ${issue.message}`;
  }
  return issue.message;
}
