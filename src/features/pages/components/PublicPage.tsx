import { useParams } from "react-router";
import { usePublicSite, useSiteParam } from "@/features/sites/hooks";
import { EntryList } from "@/renderer/blocks/EntryList";
import { PageRenderer } from "@/renderer/PageRenderer";
import { NotFound } from "@/shared/ui/NotFound";
import { usePublishedPage } from "../hooks/usePages";

/** How many entries a content type's page shows before "Show more". */
const COLLECTION_PAGE_SIZE = 12;

/**
 * What `/sites/:site` ("home") and `/sites/:site/:slug` show:
 *  1. the published page with that address, if there is one;
 *  2. otherwise, if it is the key of a content type that lists its entries,
 *     the page of that type (e.g. /sites/bakery/recipe);
 *  3. otherwise "Page not found".
 */
export function PublicPage() {
  const site = useSiteParam();
  const { slug = "home" } = useParams();
  // Already loaded by the layout: the site's pages and listed content types.
  const { data: publicSite } = usePublicSite(site);
  const isPage = publicSite?.pages.some((page) => page.slug === slug) ?? true;
  const collection = isPage ? undefined : publicSite?.collections.find((c) => c.key === slug);

  if (collection) {
    return (
      <div className="collection-page">
        <h1>{collection.name}</h1>
        <EntryList contentType={collection.key} limit={COLLECTION_PAGE_SIZE} />
      </div>
    );
  }
  return <Page site={site} slug={slug} />;
}

function Page({ site, slug }: { site: string; slug: string }) {
  const { data: page, isPending, isError } = usePublishedPage(site, slug);

  if (isPending) return <p className="muted">Loading…</p>;
  if (isError) return <p>Could not load this page.</p>;
  if (!page) return <NotFound />;

  return <PageRenderer blocks={page.blocks} />;
}
