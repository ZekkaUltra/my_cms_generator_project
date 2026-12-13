import type { Page } from "../src/features/pages/types.js";
import type { Block } from "../src/renderer/types.js";
import { getDb } from "./lib/db.js";

/**
 * Page queries. Every function takes a siteId so one site can never read
 * another site's pages.
 */

type PageRow = {
  id: string;
  slug: string;
  title: string;
  status: Page["status"];
  blocks: unknown;
  updatedAt: Date;
};

/** Converts a database row to the shape the frontend expects. */
function toPage(row: PageRow): Page {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    status: row.status,
    // Stored as JSON. Validate blocks when they are written (not built yet).
    blocks: row.blocks as Block[],
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Admin: all pages of a site, drafts included, newest first. */
export async function listPages(siteId: string): Promise<Page[]> {
  const rows = await getDb().page.findMany({
    where: { siteId },
    orderBy: { updatedAt: "desc" },
  });
  return rows.map(toPage);
}

/** Admin: one page with its current draft content. */
export async function getDraftPage(
  siteId: string,
  slug: string,
): Promise<Page | null> {
  const row = await getDb().page.findUnique({
    where: { siteId_slug: { siteId, slug } },
  });
  return row ? toPage(row) : null;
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
