// POST /api/admin/sites  { siteName, subdomain }: a logged-in user creates
// another site and becomes its admin.
import { newSiteSchema } from "../../../src/features/auth/authSchemas.js";
import { requireUser } from "../../../server/lib/auth.js";
import { assertSameOrigin, handler, json, readJson } from "../../../server/lib/http.js";
import { createSiteForUser } from "../../../server/sites.js";

export const POST = handler(async (request) => {
  assertSameOrigin(request);
  const user = await requireUser(request);
  const input = await readJson(request, newSiteSchema);
  return json(await createSiteForUser(input, user.id), { status: 201 });
});
