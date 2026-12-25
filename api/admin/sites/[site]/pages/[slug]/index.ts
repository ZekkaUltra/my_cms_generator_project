// /api/admin/sites/:site/pages/:slug
//   GET:                    the page with its draft content (any member).
//   GET  ?revisions=1:      its published versions, newest first (any member).
//   GET  ?revision=<id>:    one published version with its content (any member).
//   PUT:                    save the draft { title, blocks, updatedAt } (admins and editors).
//   POST:                   publish, i.e. make the current draft live (admins and editors
//                           whose email address is verified).
//   POST ?action=unpublish: take the page offline, keeping the draft (admins and editors).
//   DELETE:                 delete the page and its history (admins and editors).
//
// One file serves all of this because Vercel's Hobby plan allows 12 functions
// per deployment.
import { z } from "zod";
import { pageDraftSchema } from "../../../../../../src/renderer/blockSchemas.js";
import {
  ALL_ROLES,
  EDITOR_ROLES,
  requireSiteRole,
  requireVerifiedEmail,
} from "../../../../../../server/lib/auth.js";
import {
  assertSameOrigin,
  handler,
  HttpError,
  json,
  noContent,
  queryParam,
  readJson,
  routeParams,
} from "../../../../../../server/lib/http.js";
import { getSiteBySubdomain } from "../../../../../../server/lib/site.js";
import {
  deletePage,
  getDraftPage,
  getRevision,
  listRevisions,
  publishPage,
  unpublishPage,
  updateDraft,
} from "../../../../../../server/pages.js";

const ROUTE = "/api/admin/sites/:site/pages/:slug";

export const GET = handler(async (request) => {
  const params = routeParams(request, ROUTE);
  const site = await getSiteBySubdomain(params.site);
  await requireSiteRole(request, site.id, ALL_ROLES);

  const revisionId = queryParam(request, "revision");
  if (revisionId) return json(await getRevision(site.id, params.slug, revisionId));
  if (queryParam(request, "revisions")) return json(await listRevisions(site.id, params.slug));

  const page = await getDraftPage(site.id, params.slug);
  if (!page) throw new HttpError(404, "Page not found");
  return json(page);
});

const SaveDraftBody = pageDraftSchema.extend({
  /** The version the editor loaded, to detect concurrent edits. */
  updatedAt: z.iso.datetime(),
});

export const PUT = handler(async (request) => {
  assertSameOrigin(request);
  const params = routeParams(request, ROUTE);
  const site = await getSiteBySubdomain(params.site);
  await requireSiteRole(request, site.id, EDITOR_ROLES);
  const body = await readJson(request, SaveDraftBody);

  const page = await updateDraft(site.id, params.slug, {
    title: body.title,
    blocks: body.blocks,
    expectedUpdatedAt: body.updatedAt,
  });
  return json(page);
});

export const POST = handler(async (request) => {
  assertSameOrigin(request);
  const params = routeParams(request, ROUTE);
  const site = await getSiteBySubdomain(params.site);
  const { user } = await requireSiteRole(request, site.id, EDITOR_ROLES);

  const action = queryParam(request, "action") ?? "publish";
  if (action === "publish") {
    // Publishing makes content public: the account's email must be verified.
    requireVerifiedEmail(user);
    return json(await publishPage(site.id, params.slug, user.id));
  }
  if (action === "unpublish") return json(await unpublishPage(site.id, params.slug));
  throw new HttpError(400, `Unknown action "${action}"`);
});

export const DELETE = handler(async (request) => {
  assertSameOrigin(request);
  const params = routeParams(request, ROUTE);
  const site = await getSiteBySubdomain(params.site);
  await requireSiteRole(request, site.id, EDITOR_ROLES);
  await deletePage(site.id, params.slug);
  return noContent();
});
