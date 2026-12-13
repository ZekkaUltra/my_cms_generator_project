import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { authKeys } from "@/features/auth/api";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { ApiError } from "@/shared/lib/apiClient";

/** Everything the whole app needs: server-data cache, auth, and later theme, i18n... */
export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => {
    const client: QueryClient = new QueryClient({
      // If any request says "not logged in" (e.g. the session expired), mark
      // the user as logged out: RequireAuth then redirects to /login.
      queryCache: new QueryCache({
        onError: (error) => {
          if (error instanceof ApiError && error.status === 401) {
            client.setQueryData(authKeys.me, null);
          }
        },
      }),
      defaultOptions: {
        queries: {
          staleTime: 60_000,
          // Don't retry errors that won't change on retry (401, 403, 404...).
          retry: (failureCount, error) =>
            !(error instanceof ApiError && error.status < 500) &&
            failureCount < 1,
        },
      },
    });
    return client;
  });

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
}
