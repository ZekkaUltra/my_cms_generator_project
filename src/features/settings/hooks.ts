import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authKeys } from "@/features/auth/api";
import type { AuthUser, Role } from "@/features/auth/authContext";
import { siteKeys } from "@/features/sites/hooks";
import {
  acceptInvitation,
  changeMemberRole,
  deleteSite,
  fetchMembers,
  inviteMember,
  leaveSite,
  removeMember,
  renameSite,
} from "./api";

export const memberKeys = {
  all: (site: string) => ["admin", site, "members"] as const,
};

export function useMembers(site: string) {
  return useQuery({ queryKey: memberKeys.all(site), queryFn: () => fetchMembers(site) });
}

function useRefreshMembers(site: string) {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: memberKeys.all(site) });
}

export function useInviteMember(site: string) {
  const refresh = useRefreshMembers(site);
  return useMutation({
    mutationFn: (input: { email: string; role: Role }) => inviteMember(site, input),
    onSuccess: refresh,
  });
}

export function useChangeMemberRole(site: string) {
  const refresh = useRefreshMembers(site);
  return useMutation({
    mutationFn: (input: { userId: string; role: Role }) =>
      changeMemberRole(site, input.userId, input.role),
    // Also on failure: the list may show a choice the server refused.
    onSettled: refresh,
  });
}

export function useRemoveMember(site: string) {
  const refresh = useRefreshMembers(site);
  return useMutation({
    mutationFn: (userId: string) => removeMember(site, userId),
    onSuccess: refresh,
  });
}

export function useRenameSite(site: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (siteName: string) => renameSite(site, siteName),
    onSuccess: ({ name }) => {
      // The name shows in the sidebar and the site list (from "me") and on
      // the public site's header.
      queryClient.setQueryData<AuthUser | null>(authKeys.me, (user) =>
        user
          ? { ...user, sites: user.sites.map((s) => (s.subdomain === site ? { ...s, name } : s)) }
          : user,
      );
      void queryClient.invalidateQueries({ queryKey: siteKeys.public(site) });
    },
  });
}

export function useDeleteSite(site: string) {
  return useMutation({ mutationFn: () => deleteSite(site) });
}

export function useLeaveSite(site: string) {
  return useMutation({ mutationFn: () => leaveSite(site) });
}

/**
 * Removes a site from what the app remembers, after the user left or deleted
 * it. Call it right after navigating away from the site's admin: doing it
 * before would briefly show "No access".
 */
export function useForgetSite() {
  const queryClient = useQueryClient();
  return (site: string) => {
    queryClient.setQueryData<AuthUser | null>(authKeys.me, (user) =>
      user ? { ...user, sites: user.sites.filter((s) => s.subdomain !== site) } : user,
    );
    queryClient.removeQueries({ queryKey: ["admin", site] });
    queryClient.removeQueries({ queryKey: siteKeys.public(site) });
  };
}

/** The user answers an invitation; their sites and invitations are then reloaded. */
export function useAnswerInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { site: string; accept: boolean }) =>
      input.accept ? acceptInvitation(input.site) : leaveSite(input.site),
    onSettled: () => queryClient.invalidateQueries({ queryKey: authKeys.me }),
  });
}
