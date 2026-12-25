/** Builds app URLs in one place, so links never drift from the router. */

/** Admin of a site, e.g. adminPath("bakery", "/pages") → "/admin/bakery/pages". */
export function adminPath(site: string, rest = ""): string {
  return `/admin/${encodeURIComponent(site)}${rest}`;
}

/** A public page; the "home" page is the site's root. */
export function sitePath(site: string, slug = "home"): string {
  const root = `/sites/${encodeURIComponent(site)}`;
  return slug === "home" ? root : `${root}/${encodeURIComponent(slug)}`;
}

/** The public page of one entry, e.g. "/sites/bakery/recipe/<id>". */
export function entryPath(site: string, contentType: string, id: string): string {
  return `/sites/${encodeURIComponent(site)}/${encodeURIComponent(contentType)}/${encodeURIComponent(id)}`;
}

/** The public page listing a content type's entries, e.g. "/sites/bakery/recipe". */
export function collectionPath(site: string, contentType: string): string {
  return `/sites/${encodeURIComponent(site)}/${encodeURIComponent(contentType)}`;
}
