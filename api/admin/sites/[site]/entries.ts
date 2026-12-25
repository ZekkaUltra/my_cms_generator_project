// /api/admin/sites/:site/entries
//   GET    ?type=:  every entry of a content type, drafts included (any member).
//   GET    ?id=:    one entry (any member).
//   POST   ?type=:  create { data, status } (admins and editors).
//   PUT    ?id=:    save { data, status, updatedAt } (admins and editors).
//   DELETE ?id=:    delete (admins and editors).
//
// `status` is "draft" or "published". Required fields are only enforced when
// publishing, so unfinished entries can be saved as drafts. Publishing makes
// content public, so it also needs a verified email address.
import { z } from "zod";
import { entryStatusSchema } from "../../../../src/features/content-types/contentSchemas.js";
import {
  ALL_ROLES,
  EDITOR_ROLES,
  requireSiteRole,
  requireVerifiedEmail,
} from "../../../../server/lib/auth.js";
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
  createEntry,
  deleteEntry,
  getEntry,
  listEntries,
  updateEntry,
} from "../../../../server/content.js";

const ROUTE = "/api/admin/sites/:site/entries";

// `data` is checked against the content type's fields in server/content.ts.
const NewEntryBody = z.object({ data: z.unknown(), status: entryStatusSchema });
const SaveEntryBody = NewEntryBody.extend({
  /** The version the editor loaded, to detect concurrent edits. */
  updatedAt: z.iso.datetime(),
});

export const GET = handler(async (request) => {
  const site = await getSiteBySubdomain(routeParams(request, ROUTE).site);
  await requireSiteRole(request, site.id, ALL_ROLES);
  const id = queryParam(request, "id");
  if (id) return json(await getEntry(site.id, id));
  return json(await listEntries(site.id, requiredQueryParam(request, "type")));
});

export const POST = handler(async (request) => {
  assertSameOrigin(request);
  const site = await getSiteBySubdomain(routeParams(request, ROUTE).site);
  const { user } = await requireSiteRole(request, site.id, EDITOR_ROLES);
  const type = requiredQueryParam(request, "type");
  const body = await readJson(request, NewEntryBody);
  if (body.status === "published") requireVerifiedEmail(user);
  return json(await createEntry(site.id, type, body, user.id), { status: 201 });
});

export const PUT = handler(async (request) => {
  assertSameOrigin(request);
  const site = await getSiteBySubdomain(routeParams(request, ROUTE).site);
  const { user } = await requireSiteRole(request, site.id, EDITOR_ROLES);
  const id = requiredQueryParam(request, "id");
  const body = await readJson(request, SaveEntryBody);
  if (body.status === "published") requireVerifiedEmail(user);
  return json(
    await updateEntry(site.id, id, {
      data: body.data,
      status: body.status,
      expectedUpdatedAt: body.updatedAt,
    }),
  );
});

export const DELETE = handler(async (request) => {
  assertSameOrigin(request);
  const site = await getSiteBySubdomain(routeParams(request, ROUTE).site);
  await requireSiteRole(request, site.id, EDITOR_ROLES);
  await deleteEntry(site.id, requiredQueryParam(request, "id"));
  return noContent();
});
