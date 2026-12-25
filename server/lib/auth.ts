import type { Role, User } from "../generated/prisma/client.js";
import { getDb } from "./db.js";
import { verificationRequired } from "./email.js";
import { HttpError } from "./http.js";
import { hashPassword, verifyPassword } from "./password.js";
import { getSessionUser } from "./session.js";

export type { Role };

/** Every role, from most to least powerful. */
export const ALL_ROLES: Role[] = ["admin", "editor", "viewer"];

/** Roles allowed to change content. Use for future write endpoints. */
export const EDITOR_ROLES: Role[] = ["admin", "editor"];

/** Roles allowed to change the site's structure (content types, later settings and members). */
export const ADMIN_ROLES: Role[] = ["admin"];

// Used when the email is unknown, so a failed login takes the same time
// whether or not the account exists (doesn't reveal which emails exist).
let dummyHash: Promise<string> | undefined;

/** Returns the user if the email/password pair is correct, otherwise null. */
export async function authenticate(
  email: string,
  password: string,
): Promise<User | null> {
  const user = await getDb().user.findUnique({
    where: { email: email.trim().toLowerCase() },
  });
  if (!user) {
    dummyHash ??= hashPassword("not-a-real-password");
    await verifyPassword(password, await dummyHash);
    return null;
  }
  return (await verifyPassword(password, user.passwordHash)) ? user : null;
}

/** The logged-in user, or a 401 error. */
export async function requireUser(request: Request): Promise<User> {
  const user = await getSessionUser(request);
  if (!user) throw new HttpError(401, "Authentication required");
  return user;
}

/** The user's role on a site, or null if they are not a member. */
export async function getSiteRole(
  userId: string,
  siteId: string,
): Promise<Role | null> {
  const membership = await getDb().siteMember.findUnique({
    where: { siteId_userId: { siteId, userId } },
  });
  // An invitation that wasn't accepted yet gives no access.
  return membership?.acceptedAt ? membership.role : null;
}

/**
 * Guard for admin endpoints: the request must come from a logged-in user
 * whose role on this site is one of `allowed`.
 * 401 = not logged in, 403 = logged in but not allowed.
 */
export async function requireSiteRole(
  request: Request,
  siteId: string,
  allowed: Role[],
): Promise<{ user: User; role: Role }> {
  const user = await requireUser(request);
  const role = await getSiteRole(user.id, siteId);
  if (!role || !allowed.includes(role)) {
    throw new HttpError(403, "You don't have permission to do this");
  }
  return { user, role };
}

/**
 * True if the user proved they own their email address. Where no email can
 * be sent (see verificationRequired), nobody can verify, so everyone counts.
 */
export function isEmailVerified(user: User): boolean {
  return user.emailVerifiedAt !== null || !verificationRequired();
}

/**
 * Guard for what reaches other people: publishing content and inviting
 * members. 403 until the account's email address is verified.
 */
export function requireVerifiedEmail(user: User): void {
  if (!isEmailVerified(user)) {
    throw new HttpError(
      403,
      "Confirm your email address first: open the link we emailed you, or ask for a new one from your account page.",
    );
  }
}
