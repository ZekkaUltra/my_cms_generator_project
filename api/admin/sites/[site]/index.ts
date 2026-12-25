// /api/admin/sites/:site: the site itself (admins only).
//   PUT:    rename { siteName }. The site's address doesn't change.
//   DELETE: delete the site with all its pages, entries and members.
import { renameSiteSchema } from "../../../../src/features/auth/authSchemas.js";
import { ADMIN_ROLES, requireSiteRole } from "../../../../server/lib/auth.js";
import {
  assertSameOrigin,
  handler,
  json,
  noContent,
  readJson,
  routeParams,
} from "../../../../server/lib/http.js";
import { getSiteBySubdomain } from "../../../../server/lib/site.js";
import { deleteSite, renameSite } from "../../../../server/sites.js";

const ROUTE = "/api/admin/sites/:site";

export const PUT = handler(async (request) => {
  assertSameOrigin(request);
  const site = await getSiteBySubdomain(routeParams(request, ROUTE).site);
  await requireSiteRole(request, site.id, ADMIN_ROLES);
  const { siteName } = await readJson(request, renameSiteSchema);
  return json(await renameSite(site.id, siteName));
});

export const DELETE = handler(async (request) => {
  assertSameOrigin(request);
  const site = await getSiteBySubdomain(routeParams(request, ROUTE).site);
  await requireSiteRole(request, site.id, ADMIN_ROLES);
  await deleteSite(site.id);
  return noContent();
});
