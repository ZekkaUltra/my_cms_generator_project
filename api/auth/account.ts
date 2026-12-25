// /api/auth/account: the user's own account.
//   POST: register { name, email, password, siteName, subdomain }. Creates the
//         account and its first site (with the user as admin), then logs in.
//   PUT:  change password { currentPassword, newPassword }. Logs the account
//         out everywhere else.
import { changePasswordSchema, registerSchema } from "../../src/features/auth/authSchemas.js";
import { requireUser } from "../../server/lib/auth.js";
import { assertSameOrigin, handler, json, noContent, readJson } from "../../server/lib/http.js";
import {
  consumeRateLimit,
  getClientIp,
  PASSWORD_CHANGE_LIMIT,
  REGISTER_LIMIT,
} from "../../server/lib/rateLimit.js";
import { createSession, destroyOtherSessions } from "../../server/lib/session.js";
import { changePassword } from "../../server/account.js";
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

export const PUT = handler(async (request) => {
  assertSameOrigin(request);
  const user = await requireUser(request);
  // Each attempt tests the current password: limit them, in case someone got
  // hold of an open session and tries to take the account over.
  await consumeRateLimit("password-change", user.id, PASSWORD_CHANGE_LIMIT, "password change attempts");
  const input = await readJson(request, changePasswordSchema);

  await changePassword(user, input);
  await destroyOtherSessions(user.id, request);
  return noContent();
});
