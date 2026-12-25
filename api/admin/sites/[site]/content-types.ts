// /api/admin/sites/:site/content-types
//   GET:               every content type of the site (any member).
//   GET    ?key=:      one content type (any member).
//   POST:              create { key, name, fields } (admins).
//   PUT    ?key=:      change { name, fields } (admins).
//   DELETE ?key=:      delete, once it has no entries (admins).
//
// One file serves the list and the items (with ?key=) because Vercel's Hobby
// plan allows 12 functions per deployment.
import {
  contentTypeUpdateSchema,
  newContentTypeSchema,
} from "../../../../src/features/content-types/contentSchemas.js";
import { ADMIN_ROLES, ALL_ROLES, requireSiteRole } from "../../../../server/lib/auth.js";
import {
  assertSameOrigin,
  handler,
  json,
  noContent,
  queryParam,
  readJson,
  requiredQueryParam,
  routeParams,
} from "../../../../server/lib/http.js";
import { getSiteBySubdomain } from "../../../../server/lib/site.js";
import {
  createContentType,
  deleteContentType,
  getContentType,
  listContentTypes,
  updateContentType,
} from "../../../../server/content.js";

const ROUTE = "/api/admin/sites/:site/content-types";

export const GET = handler(async (request) => {
  const site = await getSiteBySubdomain(routeParams(request, ROUTE).site);
  await requireSiteRole(request, site.id, ALL_ROLES);
  const key = queryParam(request, "key");
  return json(key ? await getContentType(site.id, key) : await listContentTypes(site.id));
});

export const POST = handler(async (request) => {
  assertSameOrigin(request);
  const site = await getSiteBySubdomain(routeParams(request, ROUTE).site);
  await requireSiteRole(request, site.id, ADMIN_ROLES);
  const body = await readJson(request, newContentTypeSchema);
  return json(await createContentType(site.id, body), { status: 201 });
});

export const PUT = handler(async (request) => {
  assertSameOrigin(request);
  const site = await getSiteBySubdomain(routeParams(request, ROUTE).site);
  await requireSiteRole(request, site.id, ADMIN_ROLES);
  const key = requiredQueryParam(request, "key");
  const body = await readJson(request, contentTypeUpdateSchema);
  return json(await updateContentType(site.id, key, body));
});

export const DELETE = handler(async (request) => {
  assertSameOrigin(request);
  const site = await getSiteBySubdomain(routeParams(request, ROUTE).site);
  await requireSiteRole(request, site.id, ADMIN_ROLES);
  await deleteContentType(site.id, requiredQueryParam(request, "key"));
  return noContent();
});
