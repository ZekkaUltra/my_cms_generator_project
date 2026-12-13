// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resolveApiFile } from "./resolveApiFile";

let api: string;

beforeAll(() => {
  api = mkdtempSync(join(tmpdir(), "api-"));
  const files = [
    "admin/pages/index.ts",
    "admin/pages/[slug].ts",
    "admin/pages/special.ts",
    "sites/[site]/index.ts",
    "sites/[site]/pages.ts",
  ];
  for (const file of files) {
    mkdirSync(join(api, file, ".."), { recursive: true });
    writeFileSync(join(api, file), "");
  }
});

afterAll(() => rmSync(api, { recursive: true, force: true }));

describe("resolveApiFile", () => {
  it("maps a folder to its index.ts", () => {
    expect(resolveApiFile(api, ["admin", "pages"])).toBe(
      join(api, "admin/pages/index.ts"),
    );
  });

  it("falls back to a [param].ts file", () => {
    expect(resolveApiFile(api, ["admin", "pages", "home"])).toBe(
      join(api, "admin/pages/[slug].ts"),
    );
  });

  it("prefers an exact file name over a dynamic one", () => {
    expect(resolveApiFile(api, ["admin", "pages", "special"])).toBe(
      join(api, "admin/pages/special.ts"),
    );
  });

  it("goes through dynamic folders", () => {
    expect(resolveApiFile(api, ["sites", "demo"])).toBe(
      join(api, "sites/[site]/index.ts"),
    );
    expect(resolveApiFile(api, ["sites", "demo", "pages"])).toBe(
      join(api, "sites/[site]/pages.ts"),
    );
  });

  it("returns null when nothing matches", () => {
    expect(resolveApiFile(api, ["nope"])).toBeNull();
    expect(resolveApiFile(api, ["admin", "pages", "a", "b"])).toBeNull();
  });
});
