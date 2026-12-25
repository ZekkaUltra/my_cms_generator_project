// GET /api/sites/:site/entries: public, published entries only.
//   ?type=<key>:            the published entries of a content type, newest first.
//     &limit=<n>:           at most n of them.
//     &include=fields:      answer { contentType: { key, name, fields }, entries }
//                           instead of a plain list, to know how to display them.
//   ?id=<id>:               one published entry (a draft answers 404).
import {
  handler,
  HttpError,
  json,
  queryParam,
  requiredQueryParam,
  routeParams,
} from "../../../server/lib/http.js";
import { getSiteBySubdomain } from "../../../server/lib/site.js";
import { getPublishedEntry, listPublishedEntries } from "../../../server/content.js";

/** `?limit=`: a whole number from 1 up, or absent. */
function readLimit(request: Request): number | undefined {
  const raw = queryParam(request, "limit");
  if (raw === null) return undefined;
  const limit = Number(raw);
  if (!Number.isInteger(limit) || limit < 1) {
    throw new HttpError(400, '"limit" must be a whole number, 1 or more');
  }
  return limit;
}

export const GET = handler(async (request) => {
  const site = await getSiteBySubdomain(routeParams(request, "/api/sites/:site/entries").site);
  const id = queryParam(request, "id");
  if (id) return json(await getPublishedEntry(site.id, id));

  const list = await listPublishedEntries(
    site.id,
    requiredQueryParam(request, "type"),
    readLimit(request),
  );
  return json(queryParam(request, "include") === "fields" ? list : list.entries);
});
