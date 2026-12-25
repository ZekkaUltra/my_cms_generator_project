import {
  fieldSchema,
  validateEntryData,
} from "../src/features/content-types/contentSchemas.js";
import type {
  ContentType,
  Entry,
  EntryData,
  EntryRevision,
  EntryRevisionSummary,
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
  listed: boolean;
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
    listed: row.listed,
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
  input: { key: string; name: string; fields: FieldDefinition[]; listed: boolean },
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
        listed: input.listed,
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
  input: { name: string; fields: FieldDefinition[]; listed: boolean },
): Promise<ContentType> {
  const existing = await findContentType(siteId, key);
  const row = await getDb().contentType.update({
    where: { id: existing.id },
    data: {
      name: input.name,
      fields: input.fields as unknown as Prisma.InputJsonValue,
      listed: input.listed,
    },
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
//
// Like pages, an entry has a draft (`data`) and a live version: publishing
// copies the draft into a new row of `entry_revisions`, which is what
// visitors see until the next publish.

type EntryRow = {
  id: string;
  status: Entry["status"];
  data: unknown;
  updatedAt: Date;
  publishedAt: Date | null;
  publishedRevision: { data: unknown } | null;
};

const withLiveData = { publishedRevision: { select: { data: true } } };

function toEntry(row: EntryRow, type: { key: string; fields: unknown }): Entry {
  const fields = parseFields(type.fields);
  const data = knownData(fields, row.data);
  const live = row.publishedRevision;
  return {
    id: row.id,
    type: type.key,
    status: row.status,
    data,
    updatedAt: row.updatedAt.toISOString(),
    publishedAt: row.publishedAt?.toISOString() ?? null,
    // Compared field by field: JSON key order isn't guaranteed to match.
    hasUnpublishedChanges:
      !live || fields.some((f) => data[f.key] !== knownData(fields, live.data)[f.key]),
  };
}

/** Checks the data against the type's fields, or throws a 400 with the reason. */
function cleanData(type: { fields: unknown }, data: unknown, publishing: boolean): EntryData {
  const result = validateEntryData(parseFields(type.fields), data, publishing);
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
    include: withLiveData,
  });
  return rows.map((row) => toEntry(row, type));
}

/** The entry with this id on this site (with its content type), or a 404. */
async function findEntry(siteId: string, id: string) {
  // A malformed id can't match anything; don't send it to the database.
  const row = isUuid(id)
    ? await getDb().entry.findFirst({
        where: { id, siteId },
        include: { contentType: true, publishedRevision: true },
      })
    : null;
  if (!row) throw new HttpError(404, "Entry not found");
  return row;
}

export async function getEntry(siteId: string, id: string): Promise<Entry> {
  const row = await findEntry(siteId, id);
  return toEntry(row, row.contentType);
}

/** Creates an entry as a draft. Required fields are checked when publishing. */
export async function createEntry(
  siteId: string,
  typeKey: string,
  input: { data: unknown },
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
      data: cleanData(type, input.data, false),
      status: "draft",
      createdById: userId,
    },
    include: withLiveData,
  });
  return toEntry(row, type);
}

/**
 * Saves the draft. Visitors keep seeing the published version, if any.
 * `expectedUpdatedAt` is the version the editor loaded: if someone saved in
 * between, nothing is written and the answer is a 409.
 */
export async function updateEntry(
  siteId: string,
  id: string,
  input: { data: unknown; expectedUpdatedAt: string },
): Promise<Entry> {
  const existing = await findEntry(siteId, id);
  const data = cleanData(existing.contentType, input.data, false);

  const result = await getDb().entry.updateMany({
    where: { id, siteId, updatedAt: new Date(input.expectedUpdatedAt) },
    data: { data },
  });
  if (result.count === 0) {
    throw new HttpError(409, "Someone else changed this entry. Reload to get their version.");
  }
  return getEntry(siteId, id);
}

/**
 * Publishes the current draft: copies it into a new revision and makes that
 * revision the one visitors see, in one transaction (all or nothing).
 * This is where required fields are enforced.
 */
export async function publishEntry(siteId: string, id: string, userId: string): Promise<Entry> {
  const existing = await findEntry(siteId, id);
  const data = cleanData(existing.contentType, existing.data, true);

  await getDb().$transaction(async (tx) => {
    const revision = await tx.entryRevision.create({
      data: { entryId: existing.id, data, createdById: userId },
    });
    await tx.entry.update({
      where: { id: existing.id },
      data: {
        status: "published",
        publishedRevisionId: revision.id,
        // Keep the first publication date while the entry stays published.
        publishedAt: existing.publishedAt ?? new Date(),
      },
    });
  });
  return getEntry(siteId, id);
}

/** Takes an entry offline. Its draft and version history are kept. */
export async function unpublishEntry(siteId: string, id: string): Promise<Entry> {
  const existing = await findEntry(siteId, id);
  await getDb().entry.update({
    where: { id: existing.id },
    data: { status: "draft", publishedRevisionId: null, publishedAt: null },
  });
  return getEntry(siteId, id);
}

/** Deletes an entry for good, with its version history (database cascade). */
export async function deleteEntry(siteId: string, id: string): Promise<void> {
  const existing = await findEntry(siteId, id);
  await getDb().entry.deleteMany({ where: { id: existing.id, siteId } });
}

/** How many past versions the history shows. Older ones stay in the database. */
export const MAX_LISTED_ENTRY_REVISIONS = 50;

const withAuthor = { createdBy: { select: { name: true } } };

function toRevisionSummary(
  row: { id: string; createdAt: Date; createdBy: { name: string } | null },
  liveId: string | null,
): EntryRevisionSummary {
  return {
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    createdBy: row.createdBy?.name ?? null,
    isLive: row.id === liveId,
  };
}

/** Admin: the versions of an entry that were published, newest first. */
export async function listEntryRevisions(
  siteId: string,
  id: string,
): Promise<EntryRevisionSummary[]> {
  const entry = await findEntry(siteId, id);
  const rows = await getDb().entryRevision.findMany({
    where: { entryId: entry.id },
    orderBy: { createdAt: "desc" },
    take: MAX_LISTED_ENTRY_REVISIONS,
    select: { id: true, createdAt: true, ...withAuthor },
  });
  return rows.map((row) => toRevisionSummary(row, entry.publishedRevisionId));
}

/** Admin: one past version with its content, to load it back into the editor. */
export async function getEntryRevision(
  siteId: string,
  id: string,
  revisionId: string,
): Promise<EntryRevision> {
  const entry = await findEntry(siteId, id);
  // The revision must belong to this entry of this site.
  const row = isUuid(revisionId)
    ? await getDb().entryRevision.findFirst({
        where: { id: revisionId, entryId: entry.id },
        include: withAuthor,
      })
    : null;
  if (!row) throw new HttpError(404, "Version not found");
  return {
    ...toRevisionSummary(row, entry.publishedRevisionId),
    data: knownData(parseFields(entry.contentType.fields), row.data),
  };
}

// ── Public ─────────────────────────────────────────────────────────────
// Visitors only ever see published revisions, never drafts.

type PublishedRow = {
  id: string;
  updatedAt: Date;
  publishedAt: Date | null;
  publishedRevision: { data: unknown } | null;
};

function toPublicEntry(
  row: PublishedRow,
  type: { key: string; fields: unknown },
): PublicEntry {
  return {
    id: row.id,
    type: type.key,
    data: knownData(parseFields(type.fields), row.publishedRevision?.data),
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
  const where = {
    siteId,
    contentTypeId: type.id,
    status: "published" as const,
    publishedRevisionId: { not: null },
  };
  const [rows, total] = await Promise.all([
    db.entry.findMany({
      where,
      // The id breaks ties, so paging never repeats or skips an entry.
      orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
      skip: options.offset ?? 0,
      include: withLiveData,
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
  if (row.status !== "published" || !row.publishedRevision) {
    throw new HttpError(404, "Entry not found");
  }
  return {
    contentType: toPublicContentType(row.contentType),
    entry: toPublicEntry(row, row.contentType),
  };
}
