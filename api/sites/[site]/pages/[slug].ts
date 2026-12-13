// GET /api/sites/:site/pages/:slug: public, published content only.
import { handler, HttpError, json, routeParams } from "../../../../server/lib/http.js";
import { getSiteBySubdomain } from "../../../../server/lib/site.js";
import { getPublishedPage } from "../../../../server/pages.js";

export const GET = handler(async (request) => {
  const params = routeParams(request, "/api/sites/:site/pages/:slug");
  const site = await getSiteBySubdomain(params.site);
  const page = await getPublishedPage(site.id, params.slug);
  if (!page) throw new HttpError(404, "Page not found");
  return json(page);
});
