// POST /api/admin/pages/:slug/publish: make the current draft live (admins and editors).
import { EDITOR_ROLES, requireSiteRole } from "../../../../server/lib/auth.js";
import { assertSameOrigin, handler, json, pathSegment } from "../../../../server/lib/http.js";
import { getCurrentSite } from "../../../../server/lib/site.js";
import { publishPage } from "../../../../server/pages.js";

export const POST = handler(async (request) => {
  assertSameOrigin(request);
  const site = await getCurrentSite(request);
  const { user } = await requireSiteRole(request, site.id, EDITOR_ROLES);
  // The URL is /api/admin/pages/<slug>/publish, so the slug is 2nd from the end.
  return json(await publishPage(site.id, pathSegment(request, 1), user.id));
});
