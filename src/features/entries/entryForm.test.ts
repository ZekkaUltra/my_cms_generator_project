import { describe, expect, it } from "vitest";
import { validateEntryData } from "@/features/content-types/contentSchemas";
import type { FieldDefinition } from "@/features/content-types/types";
import { toEntryData, toFormValues } from "./entryForm";

const fields: FieldDefinition[] = [
  { key: "title", label: "Title", type: "text", required: true },
  { key: "price", label: "Price", type: "number", required: false },
  { key: "featured", label: "Featured", type: "boolean", required: false },
  { key: "date", label: "Date", type: "date", required: false },
];

describe("entry form conversion", () => {
  it("turns stored data into form inputs", () => {
    expect(toFormValues(fields, { title: "Hi", price: 0 })).toEqual({
      title: "Hi",
      price: "0",
      featured: false,
      date: "",
    });
  });

  it("turns form inputs back into data, leaving out empty ones", () => {
    const values = { title: "Hi", price: "12.5", featured: true, date: "" };
    expect(toEntryData(fields, values)).toEqual({ title: "Hi", price: 12.5, featured: true });
  });

  it("round-trips through validation", () => {
    const data = { title: "Hi", price: 3, featured: false, date: "2026-12-25" };
    const result = validateEntryData(fields, toEntryData(fields, toFormValues(fields, data)), true);
    expect(result).toEqual({ success: true, data });
  });

  it("keeps an unreadable number so validation can report it", () => {
    const data = toEntryData(fields, { title: "Hi", price: "abc", featured: false, date: "" });
    expect(validateEntryData(fields, data, false)).toEqual({
      success: false,
      error: "Price must be a number",
    });
  });
});
