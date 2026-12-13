// /api/admin/pages
//   GET:  every page of the site, drafts included (any member).
//   POST: create an empty draft page { title, slug } (admins and editors).
import { newPageSchema } from "../../../src/renderer/blockSchemas.js";
import { ALL_ROLES, EDITOR_ROLES, requireSiteRole } from "../../../server/lib/auth.js";
import { assertSameOrigin, handler, json, readJson } from "../../../server/lib/http.js";
import { getCurrentSite } from "../../../server/lib/site.js";
import { createPage, listPages } from "../../../server/pages.js";

export const GET = handler(async (request) => {
  const site = await getCurrentSite(request);
  await requireSiteRole(request, site.id, ALL_ROLES);
  return json(await listPages(site.id));
});

export const POST = handler(async (request) => {
  assertSameOrigin(request);
  const site = await getCurrentSite(request);
  const { user } = await requireSiteRole(request, site.id, EDITOR_ROLES);
  const body = await readJson(request, newPageSchema);
  return json(await createPage(site.id, body, user.id), { status: 201 });
});
