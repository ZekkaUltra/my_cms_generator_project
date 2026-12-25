import { consumeEmailToken, createEmailToken } from "./emailTokens.js";
import { passwordResetEmail, verificationEmail } from "./emails.js";
import type { User } from "./generated/prisma/client.js";
import { appUrl } from "./lib/appUrl.js";
import { getDb } from "./lib/db.js";
import { EmailError, sendEmail } from "./lib/email.js";
import { HttpError } from "./lib/http.js";
import { hashPassword, verifyPassword } from "./lib/password.js";

/** Changes the password after checking the current one (400 if it's wrong). */
export async function changePassword(
  user: User,
  input: { currentPassword: string; newPassword: string },
): Promise<void> {
  if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
    throw new HttpError(400, "Your current password is wrong");
  }
  if (input.newPassword === input.currentPassword) {
    throw new HttpError(400, "The new password must be different from the current one");
  }
  await getDb().user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(input.newPassword) },
  });
}

/**
 * Emails the user a link to confirm their address. Returns false if the
 * email could not be sent (the reason is logged for the site's operator).
 */
export async function sendVerificationEmail(user: User, request: Request): Promise<boolean> {
  try {
    const token = await createEmailToken(user.id, "verify_email");
    await sendEmail(verificationEmail(user.email, user.name, appUrl(request), token));
    return true;
  } catch (error) {
    if (!(error instanceof EmailError)) throw error;
    console.error(`Verification email to user ${user.id} failed: ${error.message}`);
    return false;
  }
}

const BAD_LINK = "This link is invalid or has expired. Ask for a new one.";

/** Marks the email of the token's user as verified. 400 for a bad or used link. */
export async function verifyEmail(token: string): Promise<void> {
  const userId = await consumeEmailToken(token, "verify_email");
  if (!userId) throw new HttpError(400, BAD_LINK);
  await getDb().user.updateMany({
    where: { id: userId, emailVerifiedAt: null },
    data: { emailVerifiedAt: new Date() },
  });
}

/**
 * Emails a password-reset link if an account uses this email. Says nothing
 * about whether one does: the caller answers the same either way.
 */
export async function requestPasswordReset(email: string, request: Request): Promise<void> {
  const user = await getDb().user.findUnique({ where: { email } });
  if (!user) return;
  try {
    const token = await createEmailToken(user.id, "reset_password");
    await sendEmail(passwordResetEmail(user.email, user.name, appUrl(request), token));
  } catch (error) {
    if (!(error instanceof EmailError)) throw error;
    console.error(`Password reset email to user ${user.id} failed: ${error.message}`);
  }
}

/**
 * Sets a new password from an emailed link, then logs the account out
 * everywhere: whoever had access before must log in again. Using the link
 * also proves the person owns the email address.
 */
export async function resetPassword(token: string, newPassword: string): Promise<void> {
  // Hash first: it's slow (on purpose) and must not sit inside a transaction.
  const passwordHash = await hashPassword(newPassword);
  const userId = await consumeEmailToken(token, "reset_password");
  if (!userId) throw new HttpError(400, BAD_LINK);

  const db = getDb();
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) throw new HttpError(400, BAD_LINK);
  await db.$transaction([
    db.user.update({
      where: { id: userId },
      data: { passwordHash, emailVerifiedAt: user.emailVerifiedAt ?? new Date() },
    }),
    db.session.deleteMany({ where: { userId } }),
    db.emailToken.deleteMany({ where: { userId, purpose: "reset_password" } }),
  ]);
}
