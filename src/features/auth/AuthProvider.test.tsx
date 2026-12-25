import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { AuthProvider } from "./AuthProvider";
import { useAuth } from "./authContext";

function CurrentUser() {
  const { user } = useAuth();
  return <p>{user ? `user: ${user.name}` : "logged out"}</p>;
}

function renderWithSavedValue(saved: string) {
  localStorage.setItem("cms-user", saved);
  render(
    <AuthProvider>
      <CurrentUser />
    </AuthProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
});

it("restores a valid saved user", () => {
  renderWithSavedValue(JSON.stringify({ name: "Ada", role: "editor" }));
  expect(screen.getByText("user: Ada")).toBeInTheDocument();
});

it("starts logged out when the saved value is not valid JSON", () => {
  renderWithSavedValue("{oops");
  expect(screen.getByText("logged out")).toBeInTheDocument();
});

it("starts logged out when the saved value is not a user", () => {
  renderWithSavedValue(JSON.stringify({ name: "Ada", role: "owner" }));
  expect(screen.getByText("logged out")).toBeInTheDocument();
});
