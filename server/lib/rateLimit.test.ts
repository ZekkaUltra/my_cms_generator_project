// @vitest-environment node
import { describe, expect, it } from "vitest";
import { getClientIp, retryAfterSeconds, TooManyAttemptsError } from "./rateLimit";

function request(headers: Record<string, string>) {
  return new Request("https://example.com/api/auth/session", { headers });
}

describe("getClientIp", () => {
  it("prefers x-real-ip", () => {
    expect(getClientIp(request({ "x-real-ip": "1.2.3.4", "x-forwarded-for": "5.6.7.8" }))).toBe("1.2.3.4");
  });

  it("falls back to the first x-forwarded-for address", () => {
    expect(getClientIp(request({ "x-forwarded-for": " 5.6.7.8 , 10.0.0.1" }))).toBe("5.6.7.8");
  });

  it('returns "unknown" without headers', () => {
    expect(getClientIp(request({}))).toBe("unknown");
  });
});

describe("retryAfterSeconds", () => {
  const now = new Date("2026-01-01T12:00:00Z");

  it("is the time until the oldest failure leaves the window", () => {
    const oldest = new Date("2026-01-01T11:50:00Z"); // 10 min ago
    expect(retryAfterSeconds(oldest, 15 * 60_000, now)).toBe(5 * 60);
  });

  it("rounds up and is never below one second", () => {
    expect(retryAfterSeconds(new Date(now.getTime() - 999), 1000, now)).toBe(1);
    expect(retryAfterSeconds(new Date(now.getTime() - 5000), 1000, now)).toBe(1);
  });
});

describe("TooManyAttemptsError", () => {
  it("is a 429 with Retry-After and a readable message", () => {
    const error = new TooManyAttemptsError(61);
    expect(error.status).toBe(429);
    expect(error.headers).toEqual({ "Retry-After": "61" });
    expect(error.message).toBe("Too many failed login attempts. Try again in 2 minutes.");
    expect(new TooManyAttemptsError(30).message).toContain("1 minute.");
  });
});
