import type { PublicSite, SiteSummary } from "../src/features/sites/types.js";
import type { Block } from "../src/renderer/types.js";
import type { Prisma, User } from "./generated/prisma/client.js";
import { getDb } from "./lib/db.js";
import { HttpError } from "./lib/http.js";
import { hashPassword } from "./lib/password.js";

/** How many sites one person may own (be admin of), to limit abuse. */
export const MAX_SITES_PER_USER = 10;

type Tx = Prisma.TransactionClient;

/**
 * The sites the user is a member of (`accepted: true`) or the invitations
 * they haven't answered yet (`accepted: false`), oldest site first.
 */
export async function listUserSites(userId: string, accepted = true): Promise<SiteSummary[]> {
  const memberships = await getDb().siteMember.findMany({
    where: { userId, acceptedAt: accepted ? { not: null } : null },
    include: { site: { select: { subdomain: true, name: true } } },
    orderBy: { site: { createdAt: "asc" } },
  });
  return memberships.map((m) => ({
    subdomain: m.site.subdomain,
    name: m.site.name,
    role: m.role,
  }));
}

/**
 * Public: the site's name and what its menu links to: its published pages,
 * and the content types that list their published entries on a page.
 */
export async function getPublicSite(subdomain: string): Promise<PublicSite | null> {
  const site = await getDb().site.findUnique({
    where: { subdomain },
    include: {
      pages: {
        where: { status: "published", publishedRevisionId: { not: null } },
        select: { slug: true, publishedRevision: { select: { title: true } } },
        orderBy: { createdAt: "asc" },
      },
      contentTypes: {
        // Only types with something to show: no empty pages in the menu.
        where: {
          listed: true,
          entries: { some: { status: "published", publishedRevisionId: { not: null } } },
        },
        select: { key: true, name: true },
        orderBy: { name: "asc" },
      },
    },
  });
  if (!site) return null;

  const pages = site.pages
    .map((p) => ({ slug: p.slug, title: p.publishedRevision?.title ?? p.slug }))
    .sort((a, b) => Number(b.slug === "home") - Number(a.slug === "home"));
  // A page with the same address as a content type wins: that type then has
  // no page of its own, so it isn't offered in the menu.
  const pageSlugs = new Set(pages.map((p) => p.slug));
  const collections = site.contentTypes.filter((type) => !pageSlugs.has(type.key));
  return { subdomain: site.subdomain, name: site.name, pages, collections };
}

function starterBlocks(siteName: string): Block[] {
  return [
    {
      id: crypto.randomUUID(),
      type: "hero",
      props: { title: `Welcome to ${siteName}`, subtitle: "This is your new site." },
    },
    {
      id: crypto.randomUUID(),
      type: "text",
      props: { content: "Log in to the admin to edit this page and add new ones." },
    },
  ];
}

/**
 * Creates a site with `ownerId` as its admin and a published home page, so the
 * site has something to show right away. Run inside a transaction.
 */
async function createSiteWithStarter(
  tx: Tx,
  input: { siteName: string; subdomain: string },
  ownerId: string,
) {
  const site = await tx.site.create({
    data: {
      name: input.siteName,
      subdomain: input.subdomain,
      members: { create: { userId: ownerId, role: "admin" } },
    },
  });

  const blocks = starterBlocks(input.siteName) as unknown as Prisma.InputJsonValue;
  const page = await tx.page.create({
    data: { siteId: site.id, slug: "home", title: "Home", status: "published", blocks, createdById: ownerId },
  });
  const revision = await tx.pageRevision.create({
    data: { pageId: page.id, title: "Home", blocks, createdById: ownerId },
  });
  await tx.page.update({
    where: { id: page.id },
    data: { publishedRevisionId: revision.id, publishedAt: new Date() },
  });
  return site;
}

const SUBDOMAIN_TAKEN = "This site address is already taken";

function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: string }).code === "P2002";
}

/**
 * Registration: creates the user, their first site and its home page, all or
 * nothing. 409 if the email or the site address is already used.
 *
 * Note: answering "this email already has an account" tells a visitor which
 * emails are registered. That's usual for sign-up forms; the per-IP rate
 * limit on /api/auth/account keeps it from being used at scale.
 */
export async function registerAccount(input: {
  name: string;
  email: string;
  password: string;
  siteName: string;
  subdomain: string;
}): Promise<User> {
  const db = getDb();
  // Hash before the transaction: it's slow (on purpose) and needs no database.
  const passwordHash = await hashPassword(input.password);

  try {
    return await db.$transaction(async (tx) => {
      if (await tx.user.findUnique({ where: { email: input.email } })) {
        throw new HttpError(409, "An account with this email already exists. Log in instead.");
      }
      if (await tx.site.findUnique({ where: { subdomain: input.subdomain } })) {
        throw new HttpError(409, SUBDOMAIN_TAKEN);
      }
      const user = await tx.user.create({
        data: { email: input.email, name: input.name, passwordHash },
      });
      await createSiteWithStarter(tx, input, user.id);
      return user;
    });
  } catch (error) {
    // Someone else took the email or address between our check and the insert.
    if (isUniqueViolation(error)) {
      throw new HttpError(409, "This email or site address was just taken. Try another.");
    }
    throw error;
  }
}

/** A logged-in user creates another site. */
export async function createSiteForUser(
  input: { siteName: string; subdomain: string },
  userId: string,
): Promise<SiteSummary> {
  const db = getDb();
  const owned = await db.siteMember.count({
    where: { userId, role: "admin", acceptedAt: { not: null } },
  });
  if (owned >= MAX_SITES_PER_USER) {
    throw new HttpError(403, `You can own at most ${MAX_SITES_PER_USER} sites`);
  }

  try {
    const site = await db.$transaction(async (tx) => {
      if (await tx.site.findUnique({ where: { subdomain: input.subdomain } })) {
        throw new HttpError(409, SUBDOMAIN_TAKEN);
      }
      return createSiteWithStarter(tx, input, userId);
    });
    return { subdomain: site.subdomain, name: site.name, role: "admin" };
  } catch (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, SUBDOMAIN_TAKEN);
    throw error;
  }
}

/** Admin: changes the site's display name. Its address stays the same. */
export async function renameSite(siteId: string, name: string): Promise<{ name: string }> {
  const site = await getDb().site.update({ where: { id: siteId }, data: { name } });
  return { name: site.name };
}

/** Admin: deletes a site with everything in it: pages, entries, members. */
export async function deleteSite(siteId: string): Promise<void> {
  await getDb().$transaction(async (tx) => {
    // Entries first: a content type can't be deleted while entries use it.
    await tx.entry.deleteMany({ where: { siteId } });
    await tx.site.delete({ where: { id: siteId } });
  });
}
