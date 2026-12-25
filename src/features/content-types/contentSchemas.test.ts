import { describe, expect, it } from "vitest";
import {
  contentTypeKeyFromName,
  entryLayout,
  entryTitle,
  fieldKeyFromLabel,
  newContentTypeSchema,
  validateEntryData,
} from "./contentSchemas";
import type { FieldDefinition } from "./types";

const fields: FieldDefinition[] = [
  { key: "title", label: "Title", type: "text", required: true },
  { key: "body", label: "Body", type: "richtext", required: false },
  { key: "price", label: "Price", type: "number", required: false },
  { key: "featured", label: "Featured", type: "boolean", required: false },
  { key: "date", label: "Date", type: "date", required: false },
  { key: "cover", label: "Cover", type: "media", required: false },
];

describe("newContentTypeSchema", () => {
  const valid = { key: "blog-post", name: "Blog post", fields: fields.slice(0, 2) };

  it("accepts a valid content type", () => {
    expect(newContentTypeSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    ["no fields", { ...valid, fields: [] }],
    ["uppercase key", { ...valid, key: "BlogPost" }],
    ["unknown field type", { ...valid, fields: [{ ...fields[0], type: "html" }] }],
    ["field key starting with a number", { ...valid, fields: [{ ...fields[0], key: "1title" }] }],
    ["field key with a dash", { ...valid, fields: [{ ...fields[0], key: "my-title" }] }],
    ["duplicate field keys", { ...valid, fields: [fields[0], fields[0]] }],
  ])("rejects %s", (_, input) => {
    expect(newContentTypeSchema.safeParse(input).success).toBe(false);
  });

  it("names the duplicated key", () => {
    const result = newContentTypeSchema.safeParse({ ...valid, fields: [fields[0], fields[0]] });
    expect(result.error?.issues[0].message).toBe('Two fields have the key "title"');
  });
});

describe("validateEntryData", () => {
  const full = {
    title: "  Hello  ",
    body: "Text",
    price: 9.5,
    featured: true,
    date: "2026-12-25",
    cover: "https://example.com/a.png",
  };

  it("returns clean data", () => {
    expect(validateEntryData(fields, full, true)).toEqual({
      success: true,
      data: { ...full, title: "Hello" },
    });
  });

  it("drops unknown fields and empty values", () => {
    const result = validateEntryData(fields, { title: "A", body: "  ", extra: "x", price: null }, true);
    expect(result).toEqual({ success: true, data: { title: "A" } });
  });

  it("keeps false and 0, which are real values", () => {
    const result = validateEntryData(fields, { title: "A", featured: false, price: 0 }, true);
    expect(result).toEqual({ success: true, data: { title: "A", featured: false, price: 0 } });
  });

  it("requires required fields only when publishing", () => {
    expect(validateEntryData(fields, { body: "x" }, false).success).toBe(true);
    expect(validateEntryData(fields, { body: "x" }, true)).toEqual({
      success: false,
      error: "Title is required",
    });
  });

  it.each([
    ["a number as text", { title: 5 }],
    ["text as a number", { title: "A", price: "9" }],
    ["an impossible date", { title: "A", date: "2026-13-40" }],
    ["a javascript: image URL", { title: "A", cover: "javascript:alert(1)" }],
    ["an image URL that breaks out of CSS", { title: "A", cover: "https://x.com/a.png);color:red" }],
    ["text as yes/no", { title: "A", featured: "yes" }],
  ])("rejects %s, even in a draft", (_, input) => {
    expect(validateEntryData(fields, input, false).success).toBe(false);
  });

  it.each([["an array", []], ["null", null], ["a string", "x"]])("rejects %s as data", (_, input) => {
    expect(validateEntryData(fields, input, false).success).toBe(false);
  });
});

describe("helpers", () => {
  it("builds keys from names", () => {
    expect(contentTypeKeyFromName("Blog Post!")).toBe("blog-post");
    expect(fieldKeyFromLabel("Cover image")).toBe("coverImage");
    expect(fieldKeyFromLabel("Prix (€)")).toBe("prix");
    expect(fieldKeyFromLabel("3D model")).toBe("field3dModel");
    expect(fieldKeyFromLabel("!!!")).toBe("");
  });

  it("uses the first text field as the entry title", () => {
    expect(entryTitle(fields, { title: "Hello", body: "x" })).toBe("Hello");
    expect(entryTitle(fields, { body: "x" })).toBe("Untitled");
  });
});

describe("field roles", () => {
  const base = { key: "post", name: "Post" };
  const text = (key: string, role?: string) => ({ key, label: key, type: "text", required: false, role });
  const long = (key: string, role?: string) => ({ key, label: key, type: "richtext", required: false, role });
  const image = (key: string, role?: string) => ({ key, label: key, type: "media", required: false, role });

  it("accepts one field per role, each of the right type", () => {
    const fields = [text("name", "title"), image("photo", "cover"), long("story", "body"), text("extra")];
    expect(newContentTypeSchema.safeParse({ ...base, fields }).success).toBe(true);
  });

  it.each([
    ["a role on the wrong type of field", [text("name", "body")], /needs a field of another type/],
    ["two fields with the same role", [text("a", "title"), text("b", "title")], /Only one field can be the title/],
    ["an unknown role", [text("a", "hero")], /./],
  ])("rejects %s", (_, fields, message) => {
    const result = newContentTypeSchema.safeParse({ ...base, fields });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toMatch(message);
  });

  it("uses the fields given a role", () => {
    const fields = [text("ref"), text("name", "title"), long("intro"), long("story", "body")] as FieldDefinition[];
    const layout = entryLayout(fields);
    expect(layout.title?.key).toBe("name");
    expect(layout.body?.key).toBe("story");
    expect(entryTitle(fields, { ref: "A-1", name: "Real title" })).toBe("Real title");
  });

  it("falls back to the first field of each type when no role is set", () => {
    const layout = entryLayout([text("name"), image("photo"), long("story")] as FieldDefinition[]);
    expect([layout.title?.key, layout.cover?.key, layout.body?.key]).toEqual(["name", "photo", "story"]);
    expect(entryLayout([{ key: "n", label: "N", type: "number", required: false }])).toEqual({});
  });
});
