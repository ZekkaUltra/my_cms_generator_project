import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Hero } from "./Hero";

function backgroundOf(imageUrl: string) {
  render(<Hero title="Title" imageUrl={imageUrl} />);
  return screen.getByRole("heading", { name: "Title" }).parentElement!.style
    .backgroundImage;
}

it("keeps an image URL that contains spaces and parentheses", () => {
  expect(backgroundOf("/uploads/photo (1).png")).toBe(
    'url("/uploads/photo (1).png")',
  );
});

it("escapes quotes so the URL cannot break out of url()", () => {
  // The quotes stay escaped, so this is still one single url("…") value.
  expect(backgroundOf('/a.png"), url("/b.png')).toBe(
    String.raw`url("/a.png\"), url(\"/b.png")`,
  );
});
