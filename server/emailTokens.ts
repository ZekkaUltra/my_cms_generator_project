import { createHash, randomBytes } from "node:crypto";
import type { EmailTokenPurpose } from "./generated/prisma/client.js";
import { getDb } from "./lib/db.js";

const HOUR = 60 * 60 * 1000;

/** How long each kind of emailed link works. */
export const TOKEN_LIFETIME_MS: Record<EmailTokenPurpose, number> = {
  verify_email: 24 * HOUR,
  // Short: a reset link is as powerful as the password itself.
  reset_password: 1 * HOUR,
};

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Creates a single-use token for the user and returns it (it is never stored:
 * only its hash is). Any earlier token of the same kind stops working, so
 * only the latest email's link is valid.
 */
export async function createEmailToken(
  userId: string,
  purpose: EmailTokenPurpose,
): Promise<string> {
  const db = getDb();
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  await db.$transaction([
    db.emailToken.deleteMany({
      where: { OR: [{ userId, purpose }, { expiresAt: { lt: new Date(now) } }] },
    }),
    db.emailToken.create({
      data: {
        userId,
        purpose,
        tokenHash: hashToken(token),
        expiresAt: new Date(now + TOKEN_LIFETIME_MS[purpose]),
      },
    }),
  ]);
  return token;
}

/**
 * Uses up a token: returns the id of the user it was made for, or null if it
 * doesn't exist, was already used, expired, or is of another kind.
 */
export async function consumeEmailToken(
  token: string,
  purpose: EmailTokenPurpose,
): Promise<string | null> {
  const db = getDb();
  const tokenHash = hashToken(token);
  const row = await db.emailToken.findUnique({ where: { tokenHash } });
  if (!row || row.purpose !== purpose) return null;

  // Deleting is what makes it single-use: of two requests with the same
  // token, only one deletes a row.
  const deleted = await db.emailToken.deleteMany({ where: { id: row.id } });
  if (deleted.count === 0 || row.expiresAt <= new Date()) return null;
  return row.userId;
}
