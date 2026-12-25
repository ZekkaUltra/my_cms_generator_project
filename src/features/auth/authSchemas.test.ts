import { describe, expect, it } from "vitest";
import { registerSchema, subdomainFromName, subdomainSchema } from "./authSchemas";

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
