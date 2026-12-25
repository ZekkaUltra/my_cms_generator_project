// /api/admin/sites/:site/entries
//   GET    ?type=:                 every entry of a content type, drafts included (any member).
//   GET    ?id=:                   one entry, with its draft (any member).
//   GET    ?id=&revisions=1:       its published versions, newest first (any member).
//   GET    ?id=&revision=<rid>:    one published version with its content (any member).
//   POST   ?type=:                 create a draft { data } (admins and editors).
//   POST   ?id=&action=publish:    make the current draft live (admins and editors whose
//                                  email address is verified). Required fields are checked here.
//   POST   ?id=&action=unpublish:  take the entry offline, keeping the draft (admins and editors).
//   PUT    ?id=:                   save the draft { data, updatedAt } (admins and editors).
//   DELETE ?id=:                   delete the entry and its history (admins and editors).
//
// Like pages, an entry has a draft and a live version: saving never changes
// what visitors see, publishing does.
import { z } from "zod";
import {
  ALL_ROLES,
  EDITOR_ROLES,
  requireSiteRole,
  requireVerifiedEmail,
} from "../../../../server/lib/auth.js";
import {
  assertSameOrigin,
  handler,
  HttpError,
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
  getEntryRevision,
  listEntries,
  listEntryRevisions,
  publishEntry,
  unpublishEntry,
  updateEntry,
} from "../../../../server/content.js";

const ROUTE = "/api/admin/sites/:site/entries";

// `data` is checked against the content type's fields in server/content.ts.
const NewEntryBody = z.object({ data: z.unknown() });
const SaveEntryBody = NewEntryBody.extend({
  /** The version the editor loaded, to detect concurrent edits. */
  updatedAt: z.iso.datetime(),
});

export const GET = handler(async (request) => {
  const site = await getSiteBySubdomain(routeParams(request, ROUTE).site);
  await requireSiteRole(request, site.id, ALL_ROLES);

  const id = queryParam(request, "id");
  if (!id) return json(await listEntries(site.id, requiredQueryParam(request, "type")));

  const revisionId = queryParam(request, "revision");
  if (revisionId) return json(await getEntryRevision(site.id, id, revisionId));
  if (queryParam(request, "revisions")) return json(await listEntryRevisions(site.id, id));
  return json(await getEntry(site.id, id));
});

export const POST = handler(async (request) => {
  assertSameOrigin(request);
  const site = await getSiteBySubdomain(routeParams(request, ROUTE).site);
  const { user } = await requireSiteRole(request, site.id, EDITOR_ROLES);

  const action = queryParam(request, "action");
  if (action === "publish") {
    // Publishing makes content public: the account's email must be verified.
    requireVerifiedEmail(user);
    return json(await publishEntry(site.id, requiredQueryParam(request, "id"), user.id));
  }
  if (action === "unpublish") {
    return json(await unpublishEntry(site.id, requiredQueryParam(request, "id")));
  }
  if (action) throw new HttpError(400, `Unknown action "${action}"`);

  const type = requiredQueryParam(request, "type");
  const body = await readJson(request, NewEntryBody);
  return json(await createEntry(site.id, type, body, user.id), { status: 201 });
});

export const PUT = handler(async (request) => {
  assertSameOrigin(request);
  const site = await getSiteBySubdomain(routeParams(request, ROUTE).site);
  await requireSiteRole(request, site.id, EDITOR_ROLES);
  const id = requiredQueryParam(request, "id");
  const body = await readJson(request, SaveEntryBody);
  return json(await updateEntry(site.id, id, { data: body.data, expectedUpdatedAt: body.updatedAt }));
});

export const DELETE = handler(async (request) => {
  assertSameOrigin(request);
  const site = await getSiteBySubdomain(routeParams(request, ROUTE).site);
  await requireSiteRole(request, site.id, EDITOR_ROLES);
  await deleteEntry(site.id, requiredQueryParam(request, "id"));
  return noContent();
});
