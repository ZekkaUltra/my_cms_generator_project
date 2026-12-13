// POST /api/admin/sites/:site/pages/:slug/publish: make the current draft live
// (admins and editors).
import { EDITOR_ROLES, requireSiteRole } from "../../../../../../server/lib/auth.js";
import { assertSameOrigin, handler, json, routeParams } from "../../../../../../server/lib/http.js";
import { getSiteBySubdomain } from "../../../../../../server/lib/site.js";
import { publishPage } from "../../../../../../server/pages.js";

export const POST = handler(async (request) => {
  assertSameOrigin(request);
  const params = routeParams(request, "/api/admin/sites/:site/pages/:slug/publish");
  const site = await getSiteBySubdomain(params.site);
  const { user } = await requireSiteRole(request, site.id, EDITOR_ROLES);
  return json(await publishPage(site.id, params.slug, user.id));
});
