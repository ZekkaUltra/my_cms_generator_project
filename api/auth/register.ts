// POST /api/auth/register  { name, email, password, siteName, subdomain }
// Creates the account and its first site (with the user as admin), then logs in.
import { registerSchema } from "../../src/features/auth/authSchemas.js";
import { assertSameOrigin, handler, json, readJson } from "../../server/lib/http.js";
import { consumeRateLimit, getClientIp, REGISTER_LIMIT } from "../../server/lib/rateLimit.js";
import { createSession } from "../../server/lib/session.js";
import { toAuthUser } from "../../server/authUser.js";
import { registerAccount } from "../../server/sites.js";

export const POST = handler(async (request) => {
  assertSameOrigin(request);
  // Before reading the body: a blocked client gets nothing else from us.
  await consumeRateLimit("register", getClientIp(request), REGISTER_LIMIT, "sign-up attempts");
  const input = await readJson(request, registerSchema);

  const user = await registerAccount(input);
  const cookie = await createSession(user.id, request);
  return json(await toAuthUser(user), { status: 201, headers: { "Set-Cookie": cookie } });
});
