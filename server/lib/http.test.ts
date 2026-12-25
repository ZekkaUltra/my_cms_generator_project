import { describe, expect, it } from "vitest";
import { HttpError, matchPath, routeParams } from "./http";

describe("matchPath", () => {
  it("extracts named parameters", () => {
    expect(
      matchPath("/api/admin/sites/demo/pages/about/publish", "/api/admin/sites/:site/pages/:slug/publish"),
    ).toEqual({ site: "demo", slug: "about" });
  });

  it("ignores a trailing slash", () => {
    expect(matchPath("/api/sites/demo/", "/api/sites/:site")).toEqual({ site: "demo" });
  });

  it("decodes %-encoded values", () => {
    expect(matchPath("/api/sites/caf%C3%A9", "/api/sites/:site")).toEqual({ site: "café" });
  });

  it.each([
    ["/api/sites/demo/pages", "/api/sites/:site"],
    ["/api/sites", "/api/sites/:site"],
    ["/api/other/demo", "/api/sites/:site"],
    ["/api/sites/%E0%A4%A", "/api/sites/:site"],
  ])("returns null for %s", (path, pattern) => {
    expect(matchPath(path, pattern)).toBeNull();
  });
});

describe("routeParams", () => {
  it("reads parameters from the request URL", () => {
    const request = new Request("http://localhost/api/sites/demo/pages/home?x=1");
    expect(routeParams(request, "/api/sites/:site/pages/:slug")).toEqual({
      site: "demo",
      slug: "home",
    });
  });

  it("throws a 404 when the path doesn't match", () => {
    const request = new Request("http://localhost/api/sites/demo");
    expect(() => routeParams(request, "/api/sites/:site/pages/:slug")).toThrow(HttpError);
  });
});
