import type { Member } from "../src/features/sites/types.js";
import { invitationEmail } from "./emails.js";
import type { Prisma, Role, User } from "./generated/prisma/client.js";
import { appUrl } from "./lib/appUrl.js";
import { getDb } from "./lib/db.js";
import { EmailError, emailMode, sendEmail } from "./lib/email.js";
import { HttpError } from "./lib/http.js";
import { isUuid } from "./lib/ids.js";

/**
 * Who belongs to a site. A row in `site_members` without `acceptedAt` is an
 * invitation: it gives no access until the invited person accepts it.
 */

/** Members and pending invitations a site can have. */
export const MAX_MEMBERS = 50;

const LAST_ADMIN = "A site needs at least one admin. Make someone else an admin first.";

/** Admin: members first (admins, then by name), then pending invitations. */
export async function listMembers(siteId: string): Promise<Member[]> {
  const rows = await getDb().siteMember.findMany({
    where: { siteId },
    include: { user: { select: { name: true, email: true } } },
  });
  const rank = { admin: 0, editor: 1, viewer: 2 };
  return rows
    .map((row) => ({
      userId: row.userId,
      name: row.user.name,
      email: row.user.email,
      role: row.role,
      pending: row.acceptedAt === null,
    }))
    .sort(
      (a, b) =>
        Number(a.pending) - Number(b.pending) ||
        rank[a.role] - rank[b.role] ||
        a.name.localeCompare(b.name),
    );
}

/**
 * Admin: invites the account with this email. The invitation shows in the
 * person's list of sites; notifyInvitation also emails them when possible.
 *
 * Note: the answer tells whether an email has an account. Sign-up already
 * does; the caller rate-limits invitations to keep it from being used at scale.
 */
export async function inviteMember(
  siteId: string,
  input: { email: string; role: Role },
): Promise<Member> {
  const db = getDb();
  const user = await db.user.findUnique({ where: { email: input.email } });
  if (!user) {
    throw new HttpError(
      404,
      "No account uses this email. Ask the person to register first, then invite them.",
    );
  }
  if ((await db.siteMember.count({ where: { siteId } })) >= MAX_MEMBERS) {
    throw new HttpError(403, `A site can have at most ${MAX_MEMBERS} members`);
  }
  try {
    await db.siteMember.create({
      data: { siteId, userId: user.id, role: input.role, acceptedAt: null },
    });
  } catch (error) {
    // P2002 = (site_id, user_id) already exists.
    if ((error as { code?: string }).code === "P2002") {
      throw new HttpError(409, "This person is already a member or already invited");
    }
    throw error;
  }
  return { userId: user.id, name: user.name, email: user.email, role: input.role, pending: true };
}

/**
 * Runs `change` knowing the site will still have an admin afterwards.
 * Serializable: if two admins demote or remove each other at the same
 * moment, one of the two requests fails instead of leaving no admin.
 */
async function keepingAnAdmin<T>(
  siteId: string,
  change: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  try {
    return await getDb().$transaction(
      async (tx) => {
        const result = await change(tx);
        const admins = await tx.siteMember.count({
          where: { siteId, role: "admin", acceptedAt: { not: null } },
        });
        if (admins === 0) throw new HttpError(409, LAST_ADMIN);
        return result;
      },
      { isolationLevel: "Serializable" },
    );
  } catch (error) {
    // P2034 = the database refused to run two conflicting changes together.
    if ((error as { code?: string }).code === "P2034") {
      throw new HttpError(409, "Someone else changed the members at the same time. Try again.");
    }
    throw error;
  }
}

function memberNotFound(): HttpError {
  return new HttpError(404, "Member not found");
}

/** Admin: changes a member's role, or the role an invitation offers. */
export async function changeMemberRole(
  siteId: string,
  userId: string,
  role: Role,
): Promise<void> {
  if (!isUuid(userId)) throw memberNotFound();
  await keepingAnAdmin(siteId, async (tx) => {
    const result = await tx.siteMember.updateMany({ where: { siteId, userId }, data: { role } });
    if (result.count === 0) throw memberNotFound();
  });
}

/**
 * Removes a member or cancels an invitation. Used by admins for anyone, and
 * by anyone for themselves (leave a site, or decline an invitation).
 */
export async function removeMember(siteId: string, userId: string): Promise<void> {
  if (!isUuid(userId)) throw memberNotFound();
  await keepingAnAdmin(siteId, async (tx) => {
    const result = await tx.siteMember.deleteMany({ where: { siteId, userId } });
    if (result.count === 0) throw memberNotFound();
  });
}

/** The invited person accepts: from now on they are a member. */
export async function acceptInvitation(siteId: string, userId: string): Promise<void> {
  const result = await getDb().siteMember.updateMany({
    where: { siteId, userId, acceptedAt: null },
    data: { acceptedAt: new Date() },
  });
  if (result.count === 0) throw new HttpError(404, "Invitation not found");
}

/** True if the user has any row for this site: member or invited. */
export async function hasMembershipRow(siteId: string, userId: string): Promise<boolean> {
  const row = await getDb().siteMember.findUnique({
    where: { siteId_userId: { siteId, userId } },
    select: { userId: true },
  });
  return row !== null;
}

/**
 * Tells the invited person by email. Returns false if no email was sent
 * (no email service, or sending failed): the invitation still exists, and
 * the admin is told to pass the word themselves.
 */
export async function notifyInvitation(
  member: Member,
  context: { inviter: User; siteName: string },
  request: Request,
): Promise<boolean> {
  if (emailMode() === "none") return false;
  try {
    await sendEmail(
      invitationEmail(
        member.email,
        { inviterName: context.inviter.name, siteName: context.siteName, role: member.role },
        appUrl(request),
      ),
    );
    return true;
  } catch (error) {
    if (!(error instanceof EmailError)) throw error;
    console.error(`Invitation email to user ${member.userId} failed: ${error.message}`);
    return false;
  }
}
