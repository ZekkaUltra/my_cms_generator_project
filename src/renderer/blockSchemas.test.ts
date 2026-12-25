import { describe, expect, it } from "vitest";
import { blockSchema, describeIssue, pageDraftSchema, slugify, slugSchema } from "./blockSchemas";

describe("blockSchema", () => {
  it("accepts valid blocks and drops empty optional fields", () => {
    const result = blockSchema.parse({
      id: "1",
      type: "hero",
      props: { title: "Hi", subtitle: "  ", imageUrl: "" },
    });
    expect(result).toEqual({ id: "1", type: "hero", props: { title: "Hi" } });
  });

  it.each([
    "https://example.com/a.png",
    "/images/a.png",
  ])("accepts image URL %s", (imageUrl) => {
    expect(blockSchema.safeParse({ id: "1", type: "hero", props: { title: "t", imageUrl } }).success).toBe(true);
  });

  it.each([
    "javascript:alert(1)",
    "http://insecure.com/a.png",
    'https://x.com/a.png") ; background: red',
    "https://x.com/a b.png",
    "data:image/png;base64,AAAA",
  ])("rejects image URL %s", (imageUrl) => {
    expect(blockSchema.safeParse({ id: "1", type: "hero", props: { title: "t", imageUrl } }).success).toBe(false);
  });

  it("rejects unknown block types and missing required fields", () => {
    expect(blockSchema.safeParse({ id: "1", type: "script", props: {} }).success).toBe(false);
    expect(blockSchema.safeParse({ id: "1", type: "text", props: { content: " " } }).success).toBe(false);
  });
});

describe("describeIssue", () => {
  it("names the block number (1-based)", () => {
    const result = pageDraftSchema.safeParse({
      title: "Page",
      blocks: [
        { id: "1", type: "text", props: { content: "ok" } },
        { id: "2", type: "hero", props: { title: "" } },
      ],
    });
    expect(result.success).toBe(false);
    if (!result.success) expect(describeIssue(result.error)).toBe("Block 2: Title is required");
  });
});

describe("slugs", () => {
  it("slugify makes URL-friendly text", () => {
    expect(slugify("  Hello, Wörld! Été 2026 ")).toBe("hello-world-ete-2026");
  });

  it("slugSchema rejects bad and reserved slugs", () => {
    expect(slugSchema.safeParse("my-page-2").success).toBe(true);
    for (const bad of ["My Page", "-x", "x-", "a--b", "admin", "login", ""]) {
      expect(slugSchema.safeParse(bad).success).toBe(false);
    }
  });
});

describe("entries block", () => {
  const block = (props: Record<string, unknown>) => ({ id: "1", type: "entries", props });

  it("accepts a content type and a limit, and drops an empty heading", () => {
    const result = blockSchema.safeParse(block({ contentType: "blog-post", limit: 5, heading: " " }));
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.props).toEqual({ contentType: "blog-post", limit: 5 });
  });

  it.each([
    ["no content type chosen", { contentType: "", limit: 5 }, "Choose a content type"],
    ["a content type that isn't a key", { contentType: "../admin", limit: 5 }, "Choose a content type"],
    ["zero entries", { contentType: "article", limit: 0 }, "Show at least 1 entry"],
    ["too many entries", { contentType: "article", limit: 51 }, "Show at most 50 entries"],
    ["a decimal limit", { contentType: "article", limit: 2.5 }, "Number of entries must be a whole number"],
    ["an empty limit", { contentType: "article", limit: null }, "Number of entries must be a number"],
  ])("rejects %s", (_, props, message) => {
    const result = blockSchema.safeParse(block(props));
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toBe(message);
  });
});
