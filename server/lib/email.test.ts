import { afterEach, describe, expect, it, vi } from "vitest";
import { invitationEmail, passwordResetEmail, verificationEmail } from "../emails";
import { appUrl } from "./appUrl";
import { EmailError, emailMode, sendEmail, verificationRequired } from "./email";

const email = { to: "ada@example.com", subject: "Hello", text: "Text", html: "<p>Html</p>" };
const env = (values: Record<string, string>) => values as NodeJS.ProcessEnv;

afterEach(() => vi.unstubAllGlobals());

describe("emailMode", () => {
  it("uses Resend when a key is set", () => {
    expect(emailMode(env({ RESEND_API_KEY: "re_x", VERCEL: "1" }))).toBe("resend");
  });

  it("prints to the console in local development", () => {
    expect(emailMode(env({}))).toBe("console");
    expect(verificationRequired(env({}))).toBe(true);
  });

  it("is off on Vercel without a key, and then verification isn't required", () => {
    expect(emailMode(env({ VERCEL: "1" }))).toBe("none");
    expect(verificationRequired(env({ VERCEL: "1" }))).toBe(false);
  });
});

describe("sendEmail", () => {
  it("calls Resend with the key, sender and content", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response('{"id":"1"}', { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await sendEmail(email, env({ RESEND_API_KEY: "re_secret", EMAIL_FROM: "Me <me@my.site>" }));

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init?.method).toBe("POST");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer re_secret");
    expect(JSON.parse(String(init?.body))).toEqual({
      from: "Me <me@my.site>",
      to: ["ada@example.com"],
      subject: "Hello",
      text: "Text",
      html: "<p>Html</p>",
    });
  });

  it("falls back to Resend's test sender", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await sendEmail(email, env({ RESEND_API_KEY: "re_x" }));
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body)).from).toContain("onboarding@resend.dev");
  });

  it("throws EmailError when Resend refuses, without leaking the key", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => new Response('{"message":"domain not verified"}', { status: 403 })),
    );
    const error = await sendEmail(email, env({ RESEND_API_KEY: "re_secret" })).catch((e) => e);
    expect(error).toBeInstanceOf(EmailError);
    expect(error.message).toContain("403");
    expect(error.message).not.toContain("re_secret");
  });

  it("throws EmailError when Resend can't be reached", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>(async () => Promise.reject(new Error("network down"))));
    await expect(sendEmail(email, env({ RESEND_API_KEY: "re_x" }))).rejects.toBeInstanceOf(EmailError);
  });

  it("throws when email isn't configured on Vercel", async () => {
    await expect(sendEmail(email, env({ VERCEL: "1" }))).rejects.toBeInstanceOf(EmailError);
  });
});

describe("appUrl", () => {
  const forged = new Request("http://localhost:5173/api/x", { headers: { host: "evil.example" } });

  it("prefers APP_URL, without a trailing slash", () => {
    expect(appUrl(forged, env({ APP_URL: "https://my.site/", VERCEL: "1" }))).toBe("https://my.site");
  });

  it("uses Vercel's production domain in production, never the Host header", () => {
    const vars = env({
      VERCEL: "1",
      VERCEL_ENV: "production",
      VERCEL_PROJECT_PRODUCTION_URL: "my-cms.vercel.app",
      VERCEL_URL: "my-cms-abc123.vercel.app",
    });
    expect(appUrl(forged, vars)).toBe("https://my-cms.vercel.app");
  });

  it("uses the deployment's own address on a preview", () => {
    const vars = env({
      VERCEL: "1",
      VERCEL_ENV: "preview",
      VERCEL_PROJECT_PRODUCTION_URL: "my-cms.vercel.app",
      VERCEL_URL: "my-cms-abc123.vercel.app",
    });
    expect(appUrl(forged, vars)).toBe("https://my-cms-abc123.vercel.app");
  });

  it("fails on Vercel rather than trusting the request", () => {
    expect(() => appUrl(forged, env({ VERCEL: "1" }))).toThrow(/APP_URL/);
  });

  it("uses the request's address in local development", () => {
    const local = new Request("http://localhost:5173/api/x", { headers: { host: "localhost:5173" } });
    expect(appUrl(local, env({}))).toBe("http://localhost:5173");
  });
});

describe("email templates", () => {
  it("puts the token after # so it never reaches a server log", () => {
    const verify = verificationEmail("a@b.co", "Ada", "https://my.site", "tok123");
    expect(verify.text).toContain("https://my.site/verify-email#token=tok123");
    expect(verify.html).toContain("https://my.site/verify-email#token=tok123");
    const reset = passwordResetEmail("a@b.co", "Ada", "https://my.site", "tok456");
    expect(reset.text).toContain("https://my.site/reset-password#token=tok456");
  });

  it("escapes names typed by users in the HTML version", () => {
    const mail = invitationEmail(
      "a@b.co",
      { inviterName: '<img src=x onerror="alert(1)">', siteName: "<b>Site</b> & co", role: "editor" },
      "https://my.site",
    );
    expect(mail.html).not.toContain("<img");
    expect(mail.html).not.toContain("<b>Site</b>");
    expect(mail.html).toContain("&lt;b&gt;Site&lt;/b&gt; &amp; co");
    // The subject carries no user-typed text.
    expect(mail.subject).toBe("You're invited to a site on CMS Generator");
  });
});
