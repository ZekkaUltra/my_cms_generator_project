import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { vi } from "vitest";
import { AuthProvider } from "./AuthProvider";
import type { AuthUser } from "./authContext";

export const testUser: AuthUser = {
  id: "u1",
  email: "ada@example.com",
  name: "Ada",
  sites: [],
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status });
}

/**
 * Replaces `fetch` with a fake auth API. `/auth/me` answers `session` (401
 * when null) and `/auth/login` always succeeds as `testUser`.
 */
export function stubAuthApi(session: AuthUser | null) {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (url) => {
      const path = String(url);
      if (path.endsWith("/auth/login")) return json(200, testUser);
      if (path.endsWith("/auth/me")) {
        return session ? json(200, session) : json(401, { error: "Not logged in" });
      }
      return json(500, { error: "Server error" });
    }),
  );
}

/** The providers auth screens need, with a fresh cache for each test. */
export function AuthTestProviders({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
}
