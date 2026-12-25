// /api/admin/sites/:site/pages
//   GET:  every page of the site, drafts included (any member).
//   POST: create an empty draft page { title, slug } (admins and editors).
import { newPageSchema } from "../../../../../src/renderer/blockSchemas.js";
import { ALL_ROLES, EDITOR_ROLES, requireSiteRole } from "../../../../../server/lib/auth.js";
import {
  assertSameOrigin,
  handler,
  json,
  readJson,
  routeParams,
} from "../../../../../server/lib/http.js";
import { getSiteBySubdomain } from "../../../../../server/lib/site.js";
import { createPage, listPages } from "../../../../../server/pages.js";

const ROUTE = "/api/admin/sites/:site/pages";

export const GET = handler(async (request) => {
  const site = await getSiteBySubdomain(routeParams(request, ROUTE).site);
  await requireSiteRole(request, site.id, ALL_ROLES);
  return json(await listPages(site.id));
});

export const POST = handler(async (request) => {
  assertSameOrigin(request);
  const site = await getSiteBySubdomain(routeParams(request, ROUTE).site);
  const { user } = await requireSiteRole(request, site.id, EDITOR_ROLES);
  const body = await readJson(request, newPageSchema);
  return json(await createPage(site.id, body, user.id), { status: 201 });
});
