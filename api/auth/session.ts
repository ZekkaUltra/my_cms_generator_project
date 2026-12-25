// /api/auth/session: the login session, kept in an HttpOnly cookie.
//   GET:    the logged-in user with their sites and invitations, or null when
//           not logged in (that's a normal state, not an error).
//   POST:   log in { email, password }: sets the session cookie.
//   DELETE: log out: deletes the session and clears the cookie.
import { z } from "zod";
import { authenticate } from "../../server/lib/auth.js";
import { assertSameOrigin, handler, HttpError, json, readJson } from "../../server/lib/http.js";
import {
  assertLoginAllowed,
  clearFailedLogins,
  getClientIp,
  recordFailedLogin,
} from "../../server/lib/rateLimit.js";
import { createSession, destroySession, getSessionUser } from "../../server/lib/session.js";
import { toAuthUser } from "../../server/authUser.js";

export const GET = handler(async (request) => {
  const headers = { "Cache-Control": "no-store" };
  const user = await getSessionUser(request);
  if (!user) return json(null, { headers });
  return json(await toAuthUser(user), { headers });
});

const LoginBody = z.object({
  email: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(200),
});

export const POST = handler(async (request) => {
  assertSameOrigin(request);
  const { email, password } = await readJson(request, LoginBody);
  const ip = getClientIp(request);

  // Checked before the password, so a blocked attacker learns nothing.
  await assertLoginAllowed(email, ip);

  const user = await authenticate(email, password);
  if (!user) {
    await recordFailedLogin(email, ip);
    // Same message for unknown email and wrong password: don't reveal which.
    throw new HttpError(401, "Wrong email or password");
  }
  await clearFailedLogins(email, ip);

  const cookie = await createSession(user.id, request);
  return json(await toAuthUser(user), { headers: { "Set-Cookie": cookie } });
});

export const DELETE = handler(async (request) => {
  assertSameOrigin(request);
  const cookie = await destroySession(request);
  return new Response(null, { status: 204, headers: { "Set-Cookie": cookie } });
});
