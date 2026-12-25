import type { Role } from "@/features/auth/authContext";
import type { Member } from "@/features/sites/types";
import { apiClient } from "@/shared/lib/apiClient";

const sitePath = (site: string) => `/admin/sites/${encodeURIComponent(site)}`;
const membersPath = (site: string) => `${sitePath(site)}/members`;
const memberPath = (site: string, userId: string) =>
  `${membersPath(site)}?user=${encodeURIComponent(userId)}`;

export function renameSite(site: string, siteName: string): Promise<{ name: string }> {
  return apiClient<{ name: string }>(sitePath(site), {
    method: "PUT",
    body: JSON.stringify({ siteName }),
  });
}

/** Deletes the site with all its pages, entries and members. */
export function deleteSite(site: string): Promise<void> {
  return apiClient<void>(sitePath(site), { method: "DELETE" });
}

/** Members and pending invitations (admins only). */
export function fetchMembers(site: string): Promise<Member[]> {
  return apiClient<Member[]>(membersPath(site));
}

/** `emailed` tells whether the invited person was notified by email. */
export function inviteMember(
  site: string,
  input: { email: string; role: Role },
): Promise<Member & { emailed: boolean }> {
  return apiClient<Member & { emailed: boolean }>(membersPath(site), {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function changeMemberRole(site: string, userId: string, role: Role): Promise<void> {
  return apiClient<void>(memberPath(site, userId), {
    method: "PUT",
    body: JSON.stringify({ role }),
  });
}

/** Removes a member or cancels an invitation. */
export function removeMember(site: string, userId: string): Promise<void> {
  return apiClient<void>(memberPath(site, userId), { method: "DELETE" });
}

/** The logged-in user accepts their invitation to the site. */
export function acceptInvitation(site: string): Promise<void> {
  return apiClient<void>(`${membersPath(site)}?action=accept`, { method: "POST" });
}

/** The logged-in user leaves the site, or declines their invitation to it. */
export function leaveSite(site: string): Promise<void> {
  return apiClient<void>(memberPath(site, "me"), { method: "DELETE" });
}
