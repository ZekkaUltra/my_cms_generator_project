import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { createMemoryRouter, RouterProvider } from "react-router";
import { RouteError } from "./RouteError";

function Broken(): never {
  throw new Error("boom");
}

it("shows a message instead of a blank page when a screen crashes", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const router = createMemoryRouter([
    { path: "/", Component: Broken, ErrorBoundary: RouteError },
  ]);

  render(<RouterProvider router={router} />);

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Something went wrong",
  );
  error.mockRestore();
});
