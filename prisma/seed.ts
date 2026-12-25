/**
 * Demo data. Two modes:
 *
 * - `npm run db:seed` (also run by every Vercel build): only adds the demo
 *   site if the database has NO site yet. Safe on production: it never touches
 *   existing content. The demo user gets a random password nobody knows.
 *
 * - Both modes also create a first admin when ADMIN_EMAIL and ADMIN_PASSWORD
 *   are set and no user has that email yet (never changes an existing user).
 *   On Vercel: set both variables, redeploy, log in, then delete ADMIN_PASSWORD.
 *
 * - `npm run db:seed:reset` (local development): deletes and recreates the
 *   "demo" site, with the login demo@example.com / demo-password.
 *   Never run it against a database with real content on that site.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import type { Block } from "../src/renderer/types.js";
import type { Prisma } from "../server/generated/prisma/client.js";
import { getDb } from "../server/lib/db.js";
import { hashPassword } from "../server/lib/password.js";

const db = getDb();

const demoPages: {
  slug: string;
  title: string;
  status: "draft" | "published";
  blocks: Block[];
}[] = [
  {
    slug: "home",
    title: "Home",
    status: "published",
    blocks: [
      {
        id: "b1",
        type: "hero",
        props: {
          title: "Welcome to your site",
          subtitle: "This page is rendered from JSON blocks stored in PostgreSQL.",
        },
      },
      {
        id: "b2",
        type: "text",
        props: {
          content:
            "Every page is stored as a list of blocks.\n\nThe PageRenderer looks up each block's type in the block registry and renders the matching component.",
        },
      },
    ],
  },
  {
    slug: "about",
    title: "About",
    status: "published",
    blocks: [
      { id: "b1", type: "hero", props: { title: "About us" } },
      { id: "b2", type: "text", props: { content: "Tell your story here." } },
    ],
  },
  {
    slug: "draft-page",
    title: "A draft page",
    status: "draft",
    blocks: [{ id: "b1", type: "text", props: { content: "Work in progress." } }],
  },
];

async function main() {
  const reset = process.argv.includes("--reset");

  if (!reset && (await db.site.count()) > 0) {
    console.log("Database already has a site: demo content skipped.");
  } else {
    await seedDemoSite(reset);
  }

  await ensureFirstAdmin();
}

/**
 * Creates the admin from ADMIN_EMAIL / ADMIN_PASSWORD if that user doesn't
 * exist yet, and makes them admin of the site in SITE_SUBDOMAIN.
 */
async function ensureFirstAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return;

  if (await db.user.findUnique({ where: { email } })) {
    console.log(`Admin ${email} already exists: left unchanged.`);
    return;
  }
  if (password.length < 12) {
    throw new Error("ADMIN_PASSWORD must be at least 12 characters long.");
  }

  const subdomain = process.env.SITE_SUBDOMAIN ?? "demo";
  const site = await db.site.findUnique({ where: { subdomain } });
  if (!site) throw new Error(`No site "${subdomain}" to make ${email} admin of.`);

  await db.user.create({
    data: {
      email,
      name: process.env.ADMIN_NAME ?? "Admin",
      passwordHash: await hashPassword(password),
      emailVerifiedAt: new Date(),
      memberships: { create: { siteId: site.id, role: "admin" } },
    },
  });
  console.log(`Created admin ${email} for site "${subdomain}".`);
}

async function seedDemoSite(reset: boolean) {
  // A known password only for local resets; otherwise a random, unusable one.
  const password = reset ? "demo-password" : randomBytes(32).toString("hex");
  const passwordHash = await hashPassword(password);
  const user = await db.user.upsert({
    where: { email: "demo@example.com" },
    // A local reset also restores the documented password, in case it was
    // changed from the account page.
    update: reset ? { passwordHash, emailVerifiedAt: new Date() } : {},
    // Seeded accounts are chosen by the site's operator: no email check needed.
    create: {
      email: "demo@example.com",
      name: "Demo Admin",
      passwordHash,
      emailVerifiedAt: new Date(),
    },
  });

  // Start the demo site from scratch (cascades to its pages, entries...).
  await db.site.deleteMany({ where: { subdomain: "demo" } });
  const site = await db.site.create({
    data: {
      name: "Demo site",
      subdomain: "demo",
      members: { create: { userId: user.id, role: "admin" } },
    },
  });

  for (const demo of demoPages) {
    // Blocks are plain JSON; TypeScript interfaces need a cast to Prisma's JSON type.
    const blocks = demo.blocks as unknown as Prisma.InputJsonValue;
    const page = await db.page.create({
      data: {
        siteId: site.id,
        slug: demo.slug,
        title: demo.title,
        status: demo.status,
        blocks,
        createdById: user.id,
      },
    });

    if (demo.status === "published") {
      // Publishing = freeze the draft into a revision and point the page at it.
      const revision = await db.pageRevision.create({
        data: {
          pageId: page.id,
          title: demo.title,
          blocks,
          createdById: user.id,
        },
      });
      await db.page.update({
        where: { id: page.id },
        data: { publishedRevisionId: revision.id, publishedAt: new Date() },
      });
    }
  }

  const article = await db.contentType.create({
    data: {
      siteId: site.id,
      key: "article",
      name: "Article",
      fields: [
        { key: "title", label: "Title", type: "text", required: true, role: "title" },
        { key: "body", label: "Body", type: "richtext", required: true, role: "body" },
        { key: "cover", label: "Cover image", type: "media", required: false, role: "cover" },
      ],
    },
  });
  // Published like a page: the data is frozen into a revision that the
  // entry points to.
  const articleData = { title: "Hello world", body: "Our first article." };
  const entry = await db.entry.create({
    data: {
      siteId: site.id,
      contentTypeId: article.id,
      status: "published",
      publishedAt: new Date(),
      createdById: user.id,
      data: articleData,
    },
  });
  const entryRevision = await db.entryRevision.create({
    data: { entryId: entry.id, data: articleData, createdById: user.id },
  });
  await db.entry.update({
    where: { id: entry.id },
    data: { publishedRevisionId: entryRevision.id },
  });

  console.log(
    `Seeded site "${site.subdomain}" with ${demoPages.length} pages, 1 content type and 1 entry.`,
  );
  if (reset) console.log("Demo login: demo@example.com / demo-password");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
