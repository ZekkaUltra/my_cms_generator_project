import { isSecureRequest } from "./http.js";

/**
 * The address of the app, used to build the links we email, e.g.
 * "https://example.com" (no trailing slash).
 *
 * On Vercel it never comes from the request: a forged Host header would
 * otherwise put an attacker's address in a password-reset email. Order:
 *  1. APP_URL, if you set it (needed with a custom domain on a preview).
 *  2. Production: the project's production domain, provided by Vercel.
 *  3. Preview: that deployment's own address, provided by Vercel.
 *  4. Local development only: the address the request was made to.
 */
export function appUrl(request: Request, env: NodeJS.ProcessEnv = process.env): string {
  if (env.APP_URL) return env.APP_URL.replace(/\/+$/, "");

  if (env.VERCEL) {
    const host =
      (env.VERCEL_ENV === "production" && env.VERCEL_PROJECT_PRODUCTION_URL) || env.VERCEL_URL;
    if (!host) throw new Error("Set APP_URL: Vercel did not provide the deployment's address.");
    return `https://${host}`;
  }

  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  return `${isSecureRequest(request) ? "https" : "http"}://${host}`;
}
