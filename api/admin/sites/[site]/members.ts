// /api/admin/sites/:site/members
//   GET:                   members and pending invitations (admins).
//   POST:                  invite an existing account { email, role } (admins). The answer's
//                          `emailed` tells whether the person was notified by email.
//   POST   ?action=accept: the invited user accepts their invitation.
//   PUT    ?user=<id>:     change a member's role { role } (admins).
//   DELETE ?user=<id>:     remove a member or cancel an invitation (admins).
//   DELETE ?user=me:       leave the site, or decline an invitation (anyone, for themselves).
//
// A site always keeps at least one admin.
import {
  inviteSchema,
  memberRoleSchema,
} from "../../../../src/features/auth/authSchemas.js";
import {
  ADMIN_ROLES,
  requireSiteRole,
  requireUser,
  requireVerifiedEmail,
} from "../../../../server/lib/auth.js";
import {
  assertSameOrigin,
  handler,
  HttpError,
  json,
  noContent,
  queryParam,
  readJson,
  requiredQueryParam,
  routeParams,
} from "../../../../server/lib/http.js";
import { consumeRateLimit, INVITE_LIMIT } from "../../../../server/lib/rateLimit.js";
import { getSiteBySubdomain } from "../../../../server/lib/site.js";
import {
  acceptInvitation,
  changeMemberRole,
  hasMembershipRow,
  inviteMember,
  listMembers,
  notifyInvitation,
  removeMember,
} from "../../../../server/members.js";

const ROUTE = "/api/admin/sites/:site/members";

export const GET = handler(async (request) => {
  const site = await getSiteBySubdomain(routeParams(request, ROUTE).site);
  await requireSiteRole(request, site.id, ADMIN_ROLES);
  return json(await listMembers(site.id));
});

export const POST = handler(async (request) => {
  assertSameOrigin(request);
  const site = await getSiteBySubdomain(routeParams(request, ROUTE).site);

  const action = queryParam(request, "action");
  if (action === "accept") {
    // The caller has no role yet: the invitation itself is what's checked.
    const user = await requireUser(request);
    // Whoever accepts must own the invited address: without this, someone
    // could register with another person's email and take their invitation.
    requireVerifiedEmail(user);
    await acceptInvitation(site.id, user.id);
    return noContent();
  }
  if (action) throw new HttpError(400, `Unknown action "${action}"`);

  const { user } = await requireSiteRole(request, site.id, ADMIN_ROLES);
  requireVerifiedEmail(user);
  await consumeRateLimit("invite", user.id, INVITE_LIMIT, "invitations");
  const body = await readJson(request, inviteSchema);
  const member = await inviteMember(site.id, body);
  const emailed = await notifyInvitation(member, { inviter: user, siteName: site.name }, request);
  return json({ ...member, emailed }, { status: 201 });
});

export const PUT = handler(async (request) => {
  assertSameOrigin(request);
  const site = await getSiteBySubdomain(routeParams(request, ROUTE).site);
  await requireSiteRole(request, site.id, ADMIN_ROLES);
  const target = requiredQueryParam(request, "user");
  const { role } = await readJson(request, memberRoleSchema);
  await changeMemberRole(site.id, target, role);
  return noContent();
});

export const DELETE = handler(async (request) => {
  assertSameOrigin(request);
  const site = await getSiteBySubdomain(routeParams(request, ROUTE).site);
  const target = requiredQueryParam(request, "user");

  const user = await requireUser(request);
  if (target === "me" || target === user.id) {
    // Leaving or declining only needs a membership row of one's own.
    if (!(await hasMembershipRow(site.id, user.id))) {
      throw new HttpError(403, "You don't have permission to do this");
    }
    await removeMember(site.id, user.id);
  } else {
    await requireSiteRole(request, site.id, ADMIN_ROLES);
    await removeMember(site.id, target);
  }
  return noContent();
});
