import type { User } from "./generated/prisma/client.js";
import { getDb } from "./lib/db.js";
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
