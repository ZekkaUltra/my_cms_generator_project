import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { vi } from "vitest";
import { AuthProvider } from "./AuthProvider";
import type { AuthUser } from "./authContext";

export const testUser: AuthUser = {
  id: "u1",
  email: "ada@example.com",
  name: "Ada",
  emailVerified: true,
  sites: [],
  invitations: [],
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status });
}

/**
 * Replaces `fetch` with a fake auth API. `GET /auth/session` answers `session`
 * (401 when null) and `POST /auth/session` (login) always succeeds as `testUser`.
 */
export function stubAuthApi(session: AuthUser | null) {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (url, init) => {
      const path = String(url);
      if (path.endsWith("/auth/session")) {
        if (init?.method === "POST") return json(200, testUser);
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
