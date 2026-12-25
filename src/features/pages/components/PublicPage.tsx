import { useParams } from "react-router";
import { useSiteParam } from "@/features/sites/hooks";
import { PageRenderer } from "@/renderer/PageRenderer";
import { NotFound } from "@/shared/ui/NotFound";
import { usePublishedPage } from "../hooks/usePages";

/** Public page: `/sites/:site` shows "home", `/sites/:site/:slug` any published page. */
export function PublicPage() {
  const site = useSiteParam();
  const { slug = "home" } = useParams();
  const { data: page, isPending, isError } = usePublishedPage(site, slug);

  if (isPending) return <p className="muted">Loading…</p>;
  if (isError) return <p>Could not load this page.</p>;
  if (!page) return <NotFound />;

  return <PageRenderer blocks={page.blocks} />;
}
