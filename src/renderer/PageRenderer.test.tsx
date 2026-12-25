import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PageRenderer } from "./PageRenderer";
import type { Block } from "./types";

describe("PageRenderer", () => {
  it("renders each block with its matching component", () => {
    const blocks: Block[] = [
      { id: "1", type: "hero", props: { title: "Welcome", subtitle: "Hi" } },
      { id: "2", type: "text", props: { content: "First\n\nSecond" } },
    ];

    render(<PageRenderer blocks={blocks} />);

    expect(screen.getByRole("heading", { name: "Welcome" })).toBeInTheDocument();
    expect(screen.getByText("Hi")).toBeInTheDocument();
    expect(screen.getByText("First")).toBeInTheDocument();
    expect(screen.getByText("Second")).toBeInTheDocument();
  });

  it("skips unknown block types instead of crashing", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const blocks = [
      { id: "1", type: "does-not-exist", props: {} },
      { id: "2", type: "text", props: { content: "Still rendered" } },
    ] as unknown as Block[];

    render(<PageRenderer blocks={blocks} />);

    expect(screen.getByText("Still rendered")).toBeInTheDocument();
    warn.mockRestore();
  });

  it("treats inherited object keys such as \"constructor\" as unknown types", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const blocks = [
      { id: "1", type: "constructor", props: {} },
      { id: "2", type: "text", props: { content: "Still rendered" } },
    ] as unknown as Block[];

    render(<PageRenderer blocks={blocks} />);

    expect(screen.getByText("Still rendered")).toBeInTheDocument();
    warn.mockRestore();
  });

  it("skips a block that crashes and still renders the others", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const blocks = [
      { id: "1", type: "text", props: {} }, // `content` is missing
      { id: "2", type: "hero", props: { title: "Still rendered" } },
    ] as unknown as Block[];

    render(<PageRenderer blocks={blocks} />);

    expect(
      screen.getByRole("heading", { name: "Still rendered" }),
    ).toBeInTheDocument();
    error.mockRestore();
  });

  it("shows a block again once its data is fixed", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = [{ id: "1", type: "text", props: {} }] as unknown as Block[];
    const fixed: Block[] = [{ id: "1", type: "text", props: { content: "Fixed" } }];

    const { rerender } = render(<PageRenderer blocks={broken} />);
    rerender(<PageRenderer blocks={fixed} />);

    expect(screen.getByText("Fixed")).toBeInTheDocument();
    error.mockRestore();
  });
});
