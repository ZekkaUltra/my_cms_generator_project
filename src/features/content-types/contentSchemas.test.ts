import { describe, expect, it } from "vitest";
import {
  contentTypeKeyFromName,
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
