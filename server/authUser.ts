import type { AuthUser } from "../src/features/auth/authContext.js";
import type { User } from "./generated/prisma/client.js";
import { isEmailVerified } from "./lib/auth.js";
import { listUserSites } from "./sites.js";

/** What the frontend receives about the logged-in user (never the password hash). */
export async function toAuthUser(user: User): Promise<AuthUser> {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    emailVerified: isEmailVerified(user),
    sites: await listUserSites(user.id),
    invitations: await listUserSites(user.id, false),
  };
}
