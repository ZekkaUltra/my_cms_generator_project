// GET /api/admin/pages: every page of the site, drafts included.
import { requireAdmin } from "../../../server/lib/auth.js";
import { handler, json } from "../../../server/lib/http.js";
import { getCurrentSite } from "../../../server/lib/site.js";
import { listPages } from "../../../server/pages.js";

export const GET = handler(async (request) => {
  requireAdmin(request);
  const site = await getCurrentSite(request);
  return json(await listPages(site.id));
});
