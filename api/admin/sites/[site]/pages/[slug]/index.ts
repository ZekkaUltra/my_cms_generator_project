// /api/admin/sites/:site/pages/:slug
//   GET:  the page with its draft content (any member).
//   PUT:  save the draft { title, blocks, updatedAt } (admins and editors).
//   POST: publish, i.e. make the current draft live (admins and editors).
import { z } from "zod";
import { pageDraftSchema } from "../../../../../../src/renderer/blockSchemas.js";
import { ALL_ROLES, EDITOR_ROLES, requireSiteRole } from "../../../../../../server/lib/auth.js";
import {
  assertSameOrigin,
  handler,
  HttpError,
  json,
  readJson,
  routeParams,
} from "../../../../../../server/lib/http.js";
import { getSiteBySubdomain } from "../../../../../../server/lib/site.js";
import { getDraftPage, publishPage, updateDraft } from "../../../../../../server/pages.js";

const ROUTE = "/api/admin/sites/:site/pages/:slug";

export const GET = handler(async (request) => {
  const params = routeParams(request, ROUTE);
  const site = await getSiteBySubdomain(params.site);
  await requireSiteRole(request, site.id, ALL_ROLES);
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
  return json(await publishPage(site.id, params.slug, user.id));
});
