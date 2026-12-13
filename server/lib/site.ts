import { getDb } from "./db.js";
import { HttpError } from "./http.js";

/**
 * Finds the site this request is for.
 *
 * For now there is one site, chosen with the SITE_SUBDOMAIN variable. Later,
 * pick it from the request's host name (e.g. "demo.yourcms.com" → "demo",
 * or a row whose custom_domain matches).
 */
export async function getCurrentSite(_request: Request) {
  const subdomain = process.env.SITE_SUBDOMAIN ?? "demo";
  const site = await getDb().site.findUnique({ where: { subdomain } });
  if (!site) {
    throw new HttpError(404, `No site with subdomain "${subdomain}"`);
  }
  return site;
}
