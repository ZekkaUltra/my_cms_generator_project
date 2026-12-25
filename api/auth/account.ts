// /api/auth/account: the user's own account.
//   POST: register { name, email, password, siteName, subdomain }. Creates the
//         account and its first site (with the user as admin), logs in, and
//         emails a link to confirm the address.
//   POST ?action=send-verification:  email that link again (logged in).
//   POST ?action=verify-email        { token }: confirm the address.
//   POST ?action=forgot-password     { email }: email a password-reset link.
//   POST ?action=reset-password      { token, newPassword }: set a new password.
//   PUT:  change password { currentPassword, newPassword }. Logs the account
//         out everywhere else.
//
// One file serves all of this because Vercel's Hobby plan allows 12 functions
// per deployment.
import {
  changePasswordSchema,
  forgotPasswordSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "../../src/features/auth/authSchemas.js";
import { isEmailVerified, requireUser } from "../../server/lib/auth.js";
import { emailMode } from "../../server/lib/email.js";
import {
  assertSameOrigin,
  handler,
  HttpError,
  json,
  noContent,
  queryParam,
  readJson,
} from "../../server/lib/http.js";
import {
  consumeRateLimit,
  EMAIL_LINK_LIMIT,
  FORGOT_PASSWORD_EMAIL_LIMIT,
  FORGOT_PASSWORD_IP_LIMIT,
  getClientIp,
  PASSWORD_CHANGE_LIMIT,
  REGISTER_LIMIT,
  TooManyAttemptsError,
  VERIFICATION_EMAIL_LIMIT,
} from "../../server/lib/rateLimit.js";
import { createSession, destroyOtherSessions } from "../../server/lib/session.js";
import {
  changePassword,
  requestPasswordReset,
  resetPassword,
  sendVerificationEmail,
  verifyEmail,
} from "../../server/account.js";
import { toAuthUser } from "../../server/authUser.js";
import { registerAccount } from "../../server/sites.js";

const EMAIL_OFF = "This site can't send emails yet. Ask its administrator.";

async function register(request: Request): Promise<Response> {
  // Before reading the body: a blocked client gets nothing else from us.
  await consumeRateLimit("register", getClientIp(request), REGISTER_LIMIT, "sign-up attempts");
  const input = await readJson(request, registerSchema);

  const user = await registerAccount(input);
  // If this email fails, the account still works: the user can ask again.
  if (!isEmailVerified(user)) await sendVerificationEmail(user, request);
  const cookie = await createSession(user.id, request);
  return json(await toAuthUser(user), { status: 201, headers: { "Set-Cookie": cookie } });
}

async function sendVerification(request: Request): Promise<Response> {
  const user = await requireUser(request);
  if (isEmailVerified(user)) return noContent(); // nothing to do
  await consumeRateLimit("verification-email", user.id, VERIFICATION_EMAIL_LIMIT, "emails requested");
  if (!(await sendVerificationEmail(user, request))) {
    throw new HttpError(503, "We couldn't send the email. Please try again later.");
  }
  return noContent();
}

async function verify(request: Request): Promise<Response> {
  await consumeRateLimit("email-link", getClientIp(request), EMAIL_LINK_LIMIT, "attempts");
  const { token } = await readJson(request, verifyEmailSchema);
  await verifyEmail(token);
  return noContent();
}

async function forgotPassword(request: Request): Promise<Response> {
  if (emailMode() === "none") throw new HttpError(503, EMAIL_OFF);
  await consumeRateLimit("forgot-password-ip", getClientIp(request), FORGOT_PASSWORD_IP_LIMIT, "requests");
  const { email } = await readJson(request, forgotPasswordSchema);

  // Past the per-address limit we send nothing, but answer the same, so the
  // answer never tells whether an account uses this address.
  try {
    await consumeRateLimit("forgot-password-email", email, FORGOT_PASSWORD_EMAIL_LIMIT, "requests");
    await requestPasswordReset(email, request);
  } catch (error) {
    if (!(error instanceof TooManyAttemptsError)) throw error;
  }
  return noContent();
}

async function reset(request: Request): Promise<Response> {
  await consumeRateLimit("email-link", getClientIp(request), EMAIL_LINK_LIMIT, "attempts");
  const { token, newPassword } = await readJson(request, resetPasswordSchema);
  await resetPassword(token, newPassword);
  return noContent();
}

const actions: Record<string, (request: Request) => Promise<Response>> = {
  "send-verification": sendVerification,
  "verify-email": verify,
  "forgot-password": forgotPassword,
  "reset-password": reset,
};

export const POST = handler(async (request) => {
  assertSameOrigin(request);
  const action = queryParam(request, "action");
  if (!action) return register(request);
  // Object.hasOwn: "constructor" and the like are not actions.
  if (!Object.hasOwn(actions, action)) throw new HttpError(400, `Unknown action "${action}"`);
  return actions[action](request);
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
