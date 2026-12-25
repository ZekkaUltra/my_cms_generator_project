// GET /api/sites/:site/entries: public, published entries only.
//   ?type=<key>:        the published entries of a content type, newest first.
//     &limit=<n>:       at most n of them.
//     &offset=<n>:      skip the first n (to load the next ones).
//   ?id=<id>:           one published entry (a draft answers 404).
//   &include=fields:    with ?type=, answer { contentType, entries, total };
//                       with ?id=, answer { contentType, entry }. `contentType`
//                       is { key, name, fields }: how to display the entries.
//                       Without it the answer is the plain list, or the entry.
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

/** A whole number of at least `min` from the query string, or undefined if absent. */
function readNumber(request: Request, name: string, min: number): number | undefined {
  const raw = queryParam(request, name);
  if (raw === null) return undefined;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min) {
    throw new HttpError(400, `"${name}" must be a whole number, ${min} or more`);
  }
  return value;
}

export const GET = handler(async (request) => {
  const site = await getSiteBySubdomain(routeParams(request, "/api/sites/:site/entries").site);
  const withFields = queryParam(request, "include") === "fields";

  const id = queryParam(request, "id");
  if (id) {
    const detail = await getPublishedEntry(site.id, id);
    return json(withFields ? detail : detail.entry);
  }

  const list = await listPublishedEntries(site.id, requiredQueryParam(request, "type"), {
    limit: readNumber(request, "limit", 1),
    offset: readNumber(request, "offset", 0),
  });
  return json(withFields ? list : list.entries);
});
