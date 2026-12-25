import {
  fieldSchema,
  validateEntryData,
} from "../src/features/content-types/contentSchemas.js";
import type {
  ContentType,
  Entry,
  EntryData,
  FieldDefinition,
  PublicContentType,
  PublicEntry,
  PublicEntryDetail,
  PublicEntryList,
} from "../src/features/content-types/types.js";
import type { Prisma } from "./generated/prisma/client.js";
import { getDb } from "./lib/db.js";
import { HttpError } from "./lib/http.js";
import { isUuid } from "./lib/ids.js";

/**
 * Content types and entries. Every function takes a siteId so one site can
 * never read or change another site's content.
 */

/** Limits per site, to keep one account from filling the database. */
export const MAX_CONTENT_TYPES = 50;
export const MAX_ENTRIES_PER_TYPE = 1000;

function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: string }).code === "P2002";
}

/** Field definitions are stored as JSON: keep only well-formed ones. */
function parseFields(json: unknown): FieldDefinition[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((item) => {
    const result = fieldSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

/** Only the values of fields the content type still has. */
function knownData(fields: FieldDefinition[], json: unknown): EntryData {
  const source = (typeof json === "object" && json !== null ? json : {}) as Record<string, unknown>;
  const data: EntryData = {};
  for (const field of fields) {
    const value = source[field.key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      data[field.key] = value;
    }
  }
  return data;
}

// ── Content types ──────────────────────────────────────────────────────

type ContentTypeRow = {
  id: string;
  key: string;
  name: string;
  fields: unknown;
  updatedAt: Date;
  _count: { entries: number };
};

const withEntryCount = { _count: { select: { entries: true } } };

function toContentType(row: ContentTypeRow): ContentType {
  return {
    id: row.id,
    key: row.key,
    name: row.name,
    fields: parseFields(row.fields),
    entryCount: row._count.entries,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listContentTypes(siteId: string): Promise<ContentType[]> {
  const rows = await getDb().contentType.findMany({
    where: { siteId },
    include: withEntryCount,
    orderBy: { name: "asc" },
  });
  return rows.map(toContentType);
}

/** The content type with this key, or a 404. */
async function findContentType(siteId: string, key: string) {
  const row = await getDb().contentType.findUnique({
    where: { siteId_key: { siteId, key } },
    include: withEntryCount,
  });
  if (!row) throw new HttpError(404, "Content type not found");
  return row;
}

export async function getContentType(siteId: string, key: string): Promise<ContentType> {
  return toContentType(await findContentType(siteId, key));
}

export async function createContentType(
  siteId: string,
  input: { key: string; name: string; fields: FieldDefinition[] },
): Promise<ContentType> {
  const db = getDb();
  if ((await db.contentType.count({ where: { siteId } })) >= MAX_CONTENT_TYPES) {
    throw new HttpError(403, `A site can have at most ${MAX_CONTENT_TYPES} content types`);
  }
  try {
    const row = await db.contentType.create({
      data: {
        siteId,
        key: input.key,
        name: input.name,
        fields: input.fields as unknown as Prisma.InputJsonValue,
      },
      include: withEntryCount,
    });
    return toContentType(row);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new HttpError(409, `A content type with the key "${input.key}" already exists`);
    }
    throw error;
  }
}

/**
 * Changes a content type's name and fields. Existing entries keep their
 * data: values of removed fields are ignored, and a value that no longer
 * fits its field's type must be fixed the next time the entry is saved.
 */
export async function updateContentType(
  siteId: string,
  key: string,
  input: { name: string; fields: FieldDefinition[] },
): Promise<ContentType> {
  const existing = await findContentType(siteId, key);
  const row = await getDb().contentType.update({
    where: { id: existing.id },
    data: { name: input.name, fields: input.fields as unknown as Prisma.InputJsonValue },
    include: withEntryCount,
  });
  return toContentType(row);
}

/** Deletes a content type, only once it has no entries left. */
export async function deleteContentType(siteId: string, key: string): Promise<void> {
  const existing = await findContentType(siteId, key);
  const hasEntries = new HttpError(
    409,
    "This content type still has entries. Delete them first.",
  );
  if (existing._count.entries > 0) throw hasEntries;
  try {
    await getDb().contentType.delete({ where: { id: existing.id } });
  } catch (error) {
    // P2003 = foreign key: an entry was created between the check and the delete.
    if ((error as { code?: string }).code === "P2003") throw hasEntries;
    throw error;
  }
}

// ── Entries ────────────────────────────────────────────────────────────

type EntryRow = {
  id: string;
  status: Entry["status"];
  data: unknown;
  updatedAt: Date;
  publishedAt: Date | null;
};

function toEntry(row: EntryRow, type: { key: string; fields: unknown }): Entry {
  return {
    id: row.id,
    type: type.key,
    status: row.status,
    data: knownData(parseFields(type.fields), row.data),
    updatedAt: row.updatedAt.toISOString(),
    publishedAt: row.publishedAt?.toISOString() ?? null,
  };
}

/** Checks the data against the type's fields, or throws a 400 with the reason. */
function cleanData(type: { fields: unknown }, data: unknown, status: Entry["status"]): EntryData {
  const result = validateEntryData(parseFields(type.fields), data, status === "published");
  if (!result.success) throw new HttpError(400, result.error);
  return result.data;
}

/** Admin: every entry of a content type, drafts included, latest changes first. */
export async function listEntries(siteId: string, typeKey: string): Promise<Entry[]> {
  const type = await findContentType(siteId, typeKey);
  const rows = await getDb().entry.findMany({
    where: { siteId, contentTypeId: type.id },
    orderBy: { updatedAt: "desc" },
    take: MAX_ENTRIES_PER_TYPE,
  });
  return rows.map((row) => toEntry(row, type));
}

/** The entry with this id on this site (with its content type), or a 404. */
async function findEntry(siteId: string, id: string) {
  // A malformed id can't match anything; don't send it to the database.
  const row = isUuid(id)
    ? await getDb().entry.findFirst({ where: { id, siteId }, include: { contentType: true } })
    : null;
  if (!row) throw new HttpError(404, "Entry not found");
  return row;
}

export async function getEntry(siteId: string, id: string): Promise<Entry> {
  const row = await findEntry(siteId, id);
  return toEntry(row, row.contentType);
}

export async function createEntry(
  siteId: string,
  typeKey: string,
  input: { data: unknown; status: Entry["status"] },
  userId: string,
): Promise<Entry> {
  const db = getDb();
  const type = await findContentType(siteId, typeKey);
  if (type._count.entries >= MAX_ENTRIES_PER_TYPE) {
    throw new HttpError(403, `A content type can have at most ${MAX_ENTRIES_PER_TYPE} entries`);
  }
  const row = await db.entry.create({
    data: {
      siteId,
      contentTypeId: type.id,
      data: cleanData(type, input.data, input.status),
      status: input.status,
      publishedAt: input.status === "published" ? new Date() : null,
      createdById: userId,
    },
  });
  return toEntry(row, type);
}

/**
 * Saves an entry. `expectedUpdatedAt` is the version the editor loaded: if
 * someone saved in between, nothing is written and the answer is a 409.
 */
export async function updateEntry(
  siteId: string,
  id: string,
  input: { data: unknown; status: Entry["status"]; expectedUpdatedAt: string },
): Promise<Entry> {
  const db = getDb();
  const existing = await findEntry(siteId, id);
  const data = cleanData(existing.contentType, input.data, input.status);

  const result = await db.entry.updateMany({
    where: { id, siteId, updatedAt: new Date(input.expectedUpdatedAt) },
    data: {
      data,
      status: input.status,
      // Keep the first publication date while the entry stays published.
      publishedAt:
        input.status === "published" ? (existing.publishedAt ?? new Date()) : null,
    },
  });
  if (result.count === 0) {
    throw new HttpError(409, "Someone else changed this entry. Reload to get their version.");
  }
  return getEntry(siteId, id);
}

export async function deleteEntry(siteId: string, id: string): Promise<void> {
  const existing = await findEntry(siteId, id);
  await getDb().entry.deleteMany({ where: { id: existing.id, siteId } });
}

// ── Public ─────────────────────────────────────────────────────────────

function toPublicEntry(
  row: EntryRow,
  type: { key: string; fields: unknown },
): PublicEntry {
  return {
    id: row.id,
    type: type.key,
    data: knownData(parseFields(type.fields), row.data),
    publishedAt: (row.publishedAt ?? row.updatedAt).toISOString(),
  };
}

function toPublicContentType(type: {
  key: string;
  name: string;
  fields: unknown;
}): PublicContentType {
  return { key: type.key, name: type.name, fields: parseFields(type.fields) };
}

/**
 * Public: published entries of a content type, newest first, with the
 * type's name and fields so they can be displayed. `offset` skips the first
 * entries, to load the next ones.
 */
export async function listPublishedEntries(
  siteId: string,
  typeKey: string,
  options: { limit?: number; offset?: number } = {},
): Promise<PublicEntryList> {
  const db = getDb();
  const type = await findContentType(siteId, typeKey);
  const where = { siteId, contentTypeId: type.id, status: "published" as const };
  const [rows, total] = await Promise.all([
    db.entry.findMany({
      where,
      // The id breaks ties, so paging never repeats or skips an entry.
      orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
      skip: options.offset ?? 0,
      take: Math.min(options.limit ?? MAX_ENTRIES_PER_TYPE, MAX_ENTRIES_PER_TYPE),
    }),
    db.entry.count({ where }),
  ]);
  return {
    contentType: toPublicContentType(type),
    entries: rows.map((row) => toPublicEntry(row, type)),
    total,
  };
}

/** Public: one published entry. A draft answers 404, as if it didn't exist. */
export async function getPublishedEntry(siteId: string, id: string): Promise<PublicEntryDetail> {
  const row = await findEntry(siteId, id);
  if (row.status !== "published") throw new HttpError(404, "Entry not found");
  return {
    contentType: toPublicContentType(row.contentType),
    entry: toPublicEntry(row, row.contentType),
  };
}
