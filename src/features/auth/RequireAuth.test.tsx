import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router";
import { AuthTestProviders, stubAuthApi } from "./authTestUtils";
import { LoginPage } from "./LoginPage";
import { RequireAuth } from "./RequireAuth";

function CurrentUrl() {
  const { pathname, search, hash } = useLocation();
  return <p>at {pathname + search + hash}</p>;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

it("returns to the full URL (query string and hash) after login", async () => {
  stubAuthApi(null);
  const router = createMemoryRouter(
    [
      {
        path: "/admin/pages",
        element: (
          <RequireAuth>
            <CurrentUrl />
          </RequireAuth>
        ),
      },
      { path: "/login", Component: LoginPage },
    ],
    { initialEntries: ["/admin/pages?tab=2#seo"] },
  );
  render(
    <AuthTestProviders>
      <RouterProvider router={router} />
    </AuthTestProviders>,
  );

  await userEvent.type(await screen.findByLabelText("Email"), "ada@example.com");
  await userEvent.type(screen.getByLabelText("Password"), "secret{Enter}");

  expect(await screen.findByText("at /admin/pages?tab=2#seo")).toBeInTheDocument();
});
