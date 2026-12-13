// GET /api/pages/:slug: public, published content only.
import { getPublishedPage } from "../../server/pages.js";
import { handler, HttpError, json, lastPathSegment } from "../../server/lib/http.js";
import { getCurrentSite } from "../../server/lib/site.js";

export const GET = handler(async (request) => {
  const site = await getCurrentSite(request);
  const page = await getPublishedPage(site.id, lastPathSegment(request));
  if (!page) throw new HttpError(404, "Page not found");
  return json(page);
});
