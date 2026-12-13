// POST /api/auth/logout: deletes the session and clears the cookie.
import { assertSameOrigin, handler } from "../../server/lib/http.js";
import { destroySession } from "../../server/lib/session.js";

export const POST = handler(async (request) => {
  assertSameOrigin(request);
  const cookie = await destroySession(request);
  return new Response(null, { status: 204, headers: { "Set-Cookie": cookie } });
});
