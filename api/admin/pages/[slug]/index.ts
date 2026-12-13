// /api/admin/pages/:slug
//   GET: the page with its draft content (any member).
//   PUT: save the draft { title, blocks, updatedAt } (admins and editors).
import { z } from "zod";
import { pageDraftSchema } from "../../../../src/renderer/blockSchemas.js";
import { ALL_ROLES, EDITOR_ROLES, requireSiteRole } from "../../../../server/lib/auth.js";
import {
  assertSameOrigin,
  handler,
  HttpError,
  json,
  lastPathSegment,
  readJson,
} from "../../../../server/lib/http.js";
import { getCurrentSite } from "../../../../server/lib/site.js";
import { getDraftPage, updateDraft } from "../../../../server/pages.js";

export const GET = handler(async (request) => {
  const site = await getCurrentSite(request);
  await requireSiteRole(request, site.id, ALL_ROLES);
  const page = await getDraftPage(site.id, lastPathSegment(request));
  if (!page) throw new HttpError(404, "Page not found");
  return json(page);
});

const SaveDraftBody = pageDraftSchema.extend({
  /** The version the editor loaded, to detect concurrent edits. */
  updatedAt: z.iso.datetime(),
});

export const PUT = handler(async (request) => {
  assertSameOrigin(request);
  const site = await getCurrentSite(request);
  await requireSiteRole(request, site.id, EDITOR_ROLES);
  const body = await readJson(request, SaveDraftBody);

  const page = await updateDraft(site.id, lastPathSegment(request), {
    title: body.title,
    blocks: body.blocks,
    expectedUpdatedAt: body.updatedAt,
  });
  return json(page);
});
