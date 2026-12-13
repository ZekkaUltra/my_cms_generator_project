// GET /api/admin/pages: every page of the site, drafts included.
import { ALL_ROLES, requireSiteRole } from "../../../server/lib/auth.js";
import { handler, json } from "../../../server/lib/http.js";
import { getCurrentSite } from "../../../server/lib/site.js";
import { listPages } from "../../../server/pages.js";

export const GET = handler(async (request) => {
  const site = await getCurrentSite(request);
  // Reading is allowed to every member, viewers included.
  await requireSiteRole(request, site.id, ALL_ROLES);
  return json(await listPages(site.id));
});
