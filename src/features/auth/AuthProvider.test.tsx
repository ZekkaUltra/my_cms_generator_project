import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useAuth } from "./authContext";
import { AuthTestProviders, stubAuthApi, testUser } from "./authTestUtils";

function CurrentUser() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <p>loading</p>;
  return <p>{user ? `user: ${user.name}` : "logged out"}</p>;
}

function renderCurrentUser() {
  render(
    <AuthTestProviders>
      <CurrentUser />
    </AuthTestProviders>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

it("restores the user when the session cookie is still valid", async () => {
  stubAuthApi(testUser);
  renderCurrentUser();
  expect(await screen.findByText("user: Ada")).toBeInTheDocument();
});

it("starts logged out when there is no session", async () => {
  stubAuthApi(null);
  renderCurrentUser();
  expect(await screen.findByText("logged out")).toBeInTheDocument();
});

it("starts logged out, without crashing, when the session check fails", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () => new Response("<!doctype html>", { status: 500 })),
  );
  renderCurrentUser();
  expect(await screen.findByText("logged out")).toBeInTheDocument();
});
