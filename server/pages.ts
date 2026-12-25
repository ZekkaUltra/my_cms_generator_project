import type {
  AdminPage,
  Page,
  PageRevision,
  PageRevisionSummary,
} from "../src/features/pages/types.js";
import type { Block } from "../src/renderer/types.js";
import type { Prisma } from "./generated/prisma/client.js";
import { getDb } from "./lib/db.js";
import { HttpError } from "./lib/http.js";
import { isUuid } from "./lib/ids.js";

/**
 * Page queries. Every function takes a siteId so one site can never read or
 * change another site's pages.
 */

type PageRow = {
  id: string;
  slug: string;
  title: string;
  status: Page["status"];
  blocks: unknown;
  updatedAt: Date;
};

type AdminPageRow = PageRow & {
  publishedAt: Date | null;
  publishedRevision: { title: string; blocks: unknown } | null;
};

/** Converts a database row to the public shape. */
function toPage(row: PageRow): Page {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    status: row.status,
    // Stored as JSON and validated on write (see blockSchemas.ts).
    blocks: row.blocks as Block[],
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toAdminPage(row: AdminPageRow): AdminPage {
  const revision = row.publishedRevision;
  return {
    ...toPage(row),
    publishedAt: row.publishedAt?.toISOString() ?? null,
    // Both sides are JSONB from PostgreSQL, which normalizes key order, so
    // comparing their JSON text is reliable.
    hasUnpublishedChanges:
      !revision ||
      revision.title !== row.title ||
      JSON.stringify(revision.blocks) !== JSON.stringify(row.blocks),
  };
}

const withRevision = { publishedRevision: { select: { title: true, blocks: true } } };

/** Admin: all pages of a site, drafts included, newest first. */
export async function listPages(siteId: string): Promise<AdminPage[]> {
  const rows = await getDb().page.findMany({
    where: { siteId },
    orderBy: { updatedAt: "desc" },
    include: withRevision,
  });
  return rows.map(toAdminPage);
}

/** Admin: one page with its current draft content. */
export async function getDraftPage(
  siteId: string,
  slug: string,
): Promise<AdminPage | null> {
  const row = await getDb().page.findUnique({
    where: { siteId_slug: { siteId, slug } },
    include: withRevision,
  });
  return row ? toAdminPage(row) : null;
}

/** Admin: creates an empty draft page. 409 if the URL is taken. */
export async function createPage(
  siteId: string,
  input: { title: string; slug: string },
  userId: string,
): Promise<AdminPage> {
  try {
    const row = await getDb().page.create({
      data: { siteId, title: input.title, slug: input.slug, createdById: userId },
      include: withRevision,
    });
    return toAdminPage(row);
  } catch (error) {
    // P2002 = unique constraint failed: (site_id, slug) already exists.
    if ((error as { code?: string }).code === "P2002") {
      throw new HttpError(409, `A page with the URL "/${input.slug}" already exists`);
    }
    throw error;
  }
}

/**
 * Admin: saves the draft. `expectedUpdatedAt` is the version the editor
 * started from: if someone saved in between, nothing is written and a 409 is
 * returned, instead of silently overwriting their work.
 */
export async function updateDraft(
  siteId: string,
  slug: string,
  input: { title: string; blocks: Block[]; expectedUpdatedAt: string },
): Promise<AdminPage> {
  const db = getDb();
  const result = await db.page.updateMany({
    where: { siteId, slug, updatedAt: new Date(input.expectedUpdatedAt) },
    data: {
      title: input.title,
      blocks: input.blocks as unknown as Prisma.InputJsonValue,
    },
  });

  if (result.count === 0) {
    const exists = await db.page.findUnique({
      where: { siteId_slug: { siteId, slug } },
      select: { id: true },
    });
    throw exists
      ? new HttpError(409, "Someone else changed this page. Reload to get their version.")
      : new HttpError(404, "Page not found");
  }

  return (await getDraftPage(siteId, slug))!;
}

/**
 * Admin: publishes the current draft. Copies it into a new revision and makes
 * that revision the one visitors see, in one transaction (all or nothing).
 */
export async function publishPage(
  siteId: string,
  slug: string,
  userId: string,
): Promise<AdminPage> {
  await getDb().$transaction(async (tx) => {
    const page = await tx.page.findUnique({ where: { siteId_slug: { siteId, slug } } });
    if (!page) throw new HttpError(404, "Page not found");

    const revision = await tx.pageRevision.create({
      data: {
        pageId: page.id,
        title: page.title,
        blocks: page.blocks as Prisma.InputJsonValue,
        createdById: userId,
      },
    });
    await tx.page.update({
      where: { id: page.id },
      data: {
        status: "published",
        publishedRevisionId: revision.id,
        publishedAt: new Date(),
      },
    });
  });

  return (await getDraftPage(siteId, slug))!;
}

/**
 * Admin: takes a page offline. Visitors get "not found"; the draft and the
 * version history are kept, so it can be published again later.
 */
export async function unpublishPage(siteId: string, slug: string): Promise<AdminPage> {
  const result = await getDb().page.updateMany({
    where: { siteId, slug },
    data: { status: "draft", publishedRevisionId: null, publishedAt: null },
  });
  if (result.count === 0) throw new HttpError(404, "Page not found");
  return (await getDraftPage(siteId, slug))!;
}

/** Admin: deletes a page for good, with its version history (database cascade). */
export async function deletePage(siteId: string, slug: string): Promise<void> {
  const result = await getDb().page.deleteMany({ where: { siteId, slug } });
  if (result.count === 0) throw new HttpError(404, "Page not found");
}

/** How many past versions the history shows. Older ones stay in the database. */
export const MAX_LISTED_REVISIONS = 50;

type RevisionRow = {
  id: string;
  title: string;
  createdAt: Date;
  createdBy: { name: string } | null;
};

function toRevisionSummary(row: RevisionRow, liveId: string | null): PageRevisionSummary {
  return {
    id: row.id,
    title: row.title,
    createdAt: row.createdAt.toISOString(),
    createdBy: row.createdBy?.name ?? null,
    isLive: row.id === liveId,
  };
}

const withAuthor = { createdBy: { select: { name: true } } };

/** Admin: the versions of a page that were published, newest first. */
export async function listRevisions(
  siteId: string,
  slug: string,
): Promise<PageRevisionSummary[]> {
  const page = await getDb().page.findUnique({
    where: { siteId_slug: { siteId, slug } },
    select: {
      publishedRevisionId: true,
      revisions: {
        orderBy: { createdAt: "desc" },
        take: MAX_LISTED_REVISIONS,
        select: { id: true, title: true, createdAt: true, ...withAuthor },
      },
    },
  });
  if (!page) throw new HttpError(404, "Page not found");
  return page.revisions.map((row) => toRevisionSummary(row, page.publishedRevisionId));
}

/** Admin: one past version with its content, to load it back into the editor. */
export async function getRevision(
  siteId: string,
  slug: string,
  revisionId: string,
): Promise<PageRevision> {
  // The revision must belong to this page of this site. A malformed id can't
  // match anything; don't send it to the database.
  const row = isUuid(revisionId)
    ? await getDb().pageRevision.findFirst({
        where: { id: revisionId, page: { siteId, slug } },
        include: { ...withAuthor, page: { select: { publishedRevisionId: true } } },
      })
    : null;
  if (!row) throw new HttpError(404, "Version not found");
  return {
    ...toRevisionSummary(row, row.page.publishedRevisionId),
    blocks: row.blocks as unknown as Block[],
  };
}

/**
 * Public: the published version of a page, or null if it doesn't exist or
 * isn't published. Content comes from the published revision, so edits to
 * the draft never leak to visitors.
 */
export async function getPublishedPage(
  siteId: string,
  slug: string,
): Promise<Page | null> {
  const row = await getDb().page.findUnique({
    where: { siteId_slug: { siteId, slug } },
    include: { publishedRevision: true },
  });
  if (!row || row.status !== "published" || !row.publishedRevision) {
    return null;
  }

  const revision = row.publishedRevision;
  return toPage({
    ...row,
    title: revision.title,
    blocks: revision.blocks,
    updatedAt: row.publishedAt ?? revision.createdAt,
  });
}
