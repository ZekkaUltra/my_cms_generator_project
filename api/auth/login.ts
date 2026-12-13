// POST /api/auth/login  { email, password }: sets the session cookie.
import { z } from "zod";
import { authenticate, getSiteRole } from "../../server/lib/auth.js";
import { assertSameOrigin, handler, HttpError, json, readJson } from "../../server/lib/http.js";
import { createSession } from "../../server/lib/session.js";
import { getCurrentSite } from "../../server/lib/site.js";
import { toAuthUser } from "../../server/authUser.js";

const LoginBody = z.object({
  email: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(200),
});

export const POST = handler(async (request) => {
  assertSameOrigin(request);
  const { email, password } = await readJson(request, LoginBody);

  const user = await authenticate(email, password);
  // Same message for unknown email and wrong password: don't reveal which.
  if (!user) throw new HttpError(401, "Wrong email or password");

  const site = await getCurrentSite(request);
  const role = await getSiteRole(user.id, site.id);
  const cookie = await createSession(user.id, request);

  return json(toAuthUser(user, role), { headers: { "Set-Cookie": cookie } });
});
