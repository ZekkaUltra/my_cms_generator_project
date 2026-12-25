import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, type ReactNode } from "react";
import * as authApi from "./api";
import { AuthContext, type AuthContextValue } from "./authContext";

/**
 * Knows who is logged in by asking /api/auth/session. The session itself lives in
 * an HttpOnly cookie managed by the server.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { data: user, isPending } = useQuery({
    queryKey: authApi.authKeys.me,
    queryFn: authApi.fetchMe,
    staleTime: 5 * 60_000,
    retry: false,
  });

  const value = useMemo<AuthContextValue>(
    () => ({
      user: user ?? null,
      isLoading: isPending,
      login: async (email, password) => {
        const loggedIn = await authApi.login(email, password);
        queryClient.setQueryData(authApi.authKeys.me, loggedIn);
        return loggedIn;
      },
      register: async (input) => {
        const registered = await authApi.register(input);
        queryClient.setQueryData(authApi.authKeys.me, registered);
        return registered;
      },
      logout: async () => {
        try {
          await authApi.logout();
        } finally {
          // Mark as logged out first (RequireAuth redirects to /login), then
          // forget other cached data (drafts...) from the previous user.
          // Don't use queryClient.clear(): it would also remove the "me" query
          // this component is watching, so the logout would never show.
          queryClient.setQueryData(authApi.authKeys.me, null);
          queryClient.removeQueries({
            predicate: (query) => query.queryKey[0] !== "auth",
          });
        }
      },
    }),
    [user, isPending, queryClient],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
