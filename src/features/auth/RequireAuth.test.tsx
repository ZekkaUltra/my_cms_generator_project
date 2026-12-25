import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router";
import { AuthProvider } from "./AuthProvider";
import { LoginPage } from "./LoginPage";
import { RequireAuth } from "./RequireAuth";

function CurrentUrl() {
  const { pathname, search, hash } = useLocation();
  return <p>at {pathname + search + hash}</p>;
}

beforeEach(() => {
  localStorage.clear();
});

it("returns to the full URL (query string and hash) after login", async () => {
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
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>,
  );

  await userEvent.type(await screen.findByLabelText("Name"), "Ada{Enter}");

  expect(await screen.findByText("at /admin/pages?tab=2#seo")).toBeInTheDocument();
});
