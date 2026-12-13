// GET /api/auth/me: the logged-in user and the sites they belong to,
// or null when not logged in (that's a normal state, not an error).
import { handler, json } from "../../server/lib/http.js";
import { getSessionUser } from "../../server/lib/session.js";
import { toAuthUser } from "../../server/authUser.js";

export const GET = handler(async (request) => {
  const headers = { "Cache-Control": "no-store" };
  const user = await getSessionUser(request);
  if (!user) return json(null, { headers });
  return json(await toAuthUser(user), { headers });
});
