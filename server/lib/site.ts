import { getDb } from "./db.js";
import { HttpError } from "./http.js";

/**
 * The site with this address (the `:site` part of the URL), or a 404.
 * Later, sites can also be found by host name ("bakery.yourcms.com", or a row
 * whose custom_domain matches).
 */
export async function getSiteBySubdomain(subdomain: string) {
  const site = await getDb().site.findUnique({ where: { subdomain } });
  if (!site) throw new HttpError(404, "Site not found");
  return site;
}
