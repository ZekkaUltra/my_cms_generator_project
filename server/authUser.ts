import type { AuthUser } from "../src/features/auth/authContext.js";
import type { Role, User } from "./generated/prisma/client.js";

/** What the frontend receives about the logged-in user (never the password hash). */
export function toAuthUser(user: User, role: Role | null): AuthUser {
  return { id: user.id, email: user.email, name: user.name, role };
}
