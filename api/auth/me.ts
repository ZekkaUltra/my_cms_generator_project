// GET /api/auth/me: the logged-in user and their role on this site,
// or null when not logged in (that's a normal state, not an error).
import { getSiteRole } from "../../server/lib/auth.js";
import { handler, json } from "../../server/lib/http.js";
import { getSessionUser } from "../../server/lib/session.js";
import { getCurrentSite } from "../../server/lib/site.js";
import { toAuthUser } from "../../server/authUser.js";

export const GET = handler(async (request) => {
  const headers = { "Cache-Control": "no-store" };
  const user = await getSessionUser(request);
  if (!user) return json(null, { headers });

  const site = await getCurrentSite(request);
  const role = await getSiteRole(user.id, site.id);
  return json(toAuthUser(user, role), { headers });
});
