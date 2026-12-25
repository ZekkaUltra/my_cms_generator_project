import { describe, expect, it } from "vitest";
import {
  changePasswordSchema,
  inviteSchema,
  registerSchema,
  renameSiteSchema,
  subdomainFromName,
  subdomainSchema,
} from "./authSchemas";

const valid = {
  name: "Marie",
  email: "  Marie@Example.COM ",
  password: "correct horse battery",
  siteName: "Marie's Bakery",
  subdomain: "maries-bakery",
};

describe("subdomainSchema", () => {
  it.each(["abc", "my-site", "a1-b2-c3", "x".repeat(30)])("accepts %s", (value) => {
    expect(subdomainSchema.safeParse(value).success).toBe(true);
  });

  it.each([
    ["too short", "ab"],
    ["too long", "x".repeat(31)],
    ["uppercase", "MySite"],
    ["leading dash", "-site"],
    ["trailing dash", "site-"],
    ["double dash", "my--site"],
    ["dot", "my.site"],
    ["reserved", "admin"],
    ["reserved", "www"],
  ])("rejects %s (%s)", (_, value) => {
    expect(subdomainSchema.safeParse(value).success).toBe(false);
  });
});

describe("registerSchema", () => {
  it("normalizes the email", () => {
    expect(registerSchema.parse(valid).email).toBe("marie@example.com");
  });

  it("requires a long enough password", () => {
    const result = registerSchema.safeParse({ ...valid, password: "short" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toMatch(/at least 10/);
  });

  it("rejects an invalid email", () => {
    expect(registerSchema.safeParse({ ...valid, email: "marie" }).success).toBe(false);
  });
});

describe("subdomainFromName", () => {
  it("builds an address from a site name", () => {
    expect(subdomainFromName("Marie's Bakery!")).toBe("maries-bakery");
    expect(subdomainFromName("Café Élysée")).toBe("cafe-elysee");
  });

  it("stays within the maximum length without a trailing dash", () => {
    const result = subdomainFromName("a".repeat(29) + " b");
    expect(result.length).toBeLessThanOrEqual(30);
    expect(result.endsWith("-")).toBe(false);
  });
});

describe("changePasswordSchema", () => {
  it("accepts a long enough new password", () => {
    const input = { currentPassword: "old", newPassword: "a-long-password" };
    expect(changePasswordSchema.safeParse(input).success).toBe(true);
  });

  it.each([
    ["a short new password", { currentPassword: "old", newPassword: "short" }],
    ["a missing current password", { currentPassword: "", newPassword: "a-long-password" }],
  ])("rejects %s", (_, input) => {
    expect(changePasswordSchema.safeParse(input).success).toBe(false);
  });
});

describe("inviteSchema", () => {
  it("normalizes the email and keeps the role", () => {
    expect(inviteSchema.parse({ email: " Bob@Example.com ", role: "editor" })).toEqual({
      email: "bob@example.com",
      role: "editor",
    });
  });

  it.each([
    ["an unknown role", { email: "bob@example.com", role: "owner" }],
    ["an invalid email", { email: "bob", role: "viewer" }],
  ])("rejects %s", (_, input) => {
    expect(inviteSchema.safeParse(input).success).toBe(false);
  });
});

describe("renameSiteSchema", () => {
  it("trims the name and refuses an empty one", () => {
    expect(renameSiteSchema.parse({ siteName: "  My site " })).toEqual({ siteName: "My site" });
    expect(renameSiteSchema.safeParse({ siteName: "   " }).success).toBe(false);
  });
});
