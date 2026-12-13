// GET /api/sites/:site: public site name and menu (published pages only).
import { handler, HttpError, json, routeParams } from "../../../server/lib/http.js";
import { getPublicSite } from "../../../server/sites.js";

export const GET = handler(async (request) => {
  const { site } = routeParams(request, "/api/sites/:site");
  const publicSite = await getPublicSite(site);
  if (!publicSite) throw new HttpError(404, "Site not found");
  return json(publicSite);
});
