import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Hero } from "./Hero";

function backgroundOf(imageUrl: string) {
  render(<Hero title="Title" imageUrl={imageUrl} />);
  return screen.getByRole("heading", { name: "Title" }).parentElement!.style
    .backgroundImage;
}

it("shows a safe image URL as a quoted CSS url()", () => {
  expect(backgroundOf("/uploads/photo-1.png")).toBe(
    'url("/uploads/photo-1.png")',
  );
});

it("ignores an image URL that could break out of url()", () => {
  expect(backgroundOf('/a.png"), url("/b.png')).toBe("");
});
