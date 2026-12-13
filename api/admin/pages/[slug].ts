// GET /api/admin/pages/:slug: one page with its draft content.
import { requireAdmin } from "../../../server/lib/auth.js";
import { handler, HttpError, json, lastPathSegment } from "../../../server/lib/http.js";
import { getCurrentSite } from "../../../server/lib/site.js";
import { getDraftPage } from "../../../server/pages.js";

export const GET = handler(async (request) => {
  requireAdmin(request);
  const site = await getCurrentSite(request);
  const page = await getDraftPage(site.id, lastPathSegment(request));
  if (!page) throw new HttpError(404, "Page not found");
  return json(page);
});
