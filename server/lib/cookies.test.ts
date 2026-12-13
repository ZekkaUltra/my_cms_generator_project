// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseCookies, serializeCookie } from "./cookies";
import { assertSameOrigin, HttpError, isSecureRequest } from "./http";

describe("parseCookies", () => {
  it("reads name/value pairs and decodes values", () => {
    expect(parseCookies("a=1; b=hello%20world;c=x=y")).toEqual({
      a: "1",
      b: "hello world",
      c: "x=y",
    });
  });

  it("keeps the first value when a name repeats", () => {
    expect(parseCookies("s=first; s=second")).toEqual({ s: "first" });
  });

  it("handles a missing header and malformed parts", () => {
    expect(parseCookies(null)).toEqual({});
    expect(parseCookies("garbage; =nope; ok=1; bad=%E0%A4%A")).toEqual({
      ok: "1",
      bad: "%E0%A4%A",
    });
  });
});

describe("serializeCookie", () => {
  it("sets the security attributes", () => {
    expect(serializeCookie("s", "abc", { maxAgeSeconds: 60, secure: true })).toBe(
      "s=abc; Path=/; Max-Age=60; HttpOnly; SameSite=Lax; Secure",
    );
  });

  it("omits Secure for plain http (local development)", () => {
    expect(
      serializeCookie("s", "", { maxAgeSeconds: 0, secure: false }),
    ).not.toContain("Secure");
  });
});

function request(url: string, headers: Record<string, string> = {}) {
  return new Request(url, { method: "POST", headers });
}

describe("assertSameOrigin", () => {
  it("accepts requests from the same host", () => {
    expect(() =>
      assertSameOrigin(
        request("http://localhost:5173/api/x", {
          origin: "http://localhost:5173",
          host: "localhost:5173",
        }),
      ),
    ).not.toThrow();
  });

  it("uses the forwarded host behind a proxy (Vercel)", () => {
    expect(() =>
      assertSameOrigin(
        request("http://internal/api/x", {
          origin: "https://mysite.vercel.app",
          "x-forwarded-host": "mysite.vercel.app",
        }),
      ),
    ).not.toThrow();
  });

  it("refuses another site and invalid origins", () => {
    const evil = request("https://mysite.com/api/x", {
      origin: "https://evil.com",
      host: "mysite.com",
    });
    expect(() => assertSameOrigin(evil)).toThrow(HttpError);
    expect(() =>
      assertSameOrigin(request("https://mysite.com/api/x", { origin: "null" })),
    ).toThrow(HttpError);
  });

  it("allows non-browser clients that send no Origin", () => {
    expect(() => assertSameOrigin(request("https://mysite.com/api/x"))).not.toThrow();
  });
});

describe("isSecureRequest", () => {
  it("trusts x-forwarded-proto, then the URL", () => {
    expect(isSecureRequest(request("http://x/", { "x-forwarded-proto": "https" }))).toBe(true);
    expect(isSecureRequest(request("https://x/", { "x-forwarded-proto": "http" }))).toBe(false);
    expect(isSecureRequest(request("https://x/"))).toBe(true);
    expect(isSecureRequest(request("http://localhost/"))).toBe(false);
  });
});
