// GET /api/sites/:site/entries: public, published entries only.
//   ?type=:  the published entries of a content type, newest first.
//   ?id=:    one published entry (a draft answers 404).
import { handler, json, queryParam, requiredQueryParam, routeParams } from "../../../server/lib/http.js";
import { getSiteBySubdomain } from "../../../server/lib/site.js";
import { getPublishedEntry, listPublishedEntries } from "../../../server/content.js";

export const GET = handler(async (request) => {
  const site = await getSiteBySubdomain(routeParams(request, "/api/sites/:site/entries").site);
  const id = queryParam(request, "id");
  if (id) return json(await getPublishedEntry(site.id, id));
  return json(await listPublishedEntries(site.id, requiredQueryParam(request, "type")));
});
