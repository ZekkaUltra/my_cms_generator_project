import { useParams } from "react-router";
import { PageRenderer } from "@/renderer/PageRenderer";
import { NotFound } from "@/shared/ui/NotFound";
import { usePublishedPage } from "../hooks/usePages";

/** Public-facing page: `/` shows "home", `/:slug` shows any published page. */
export function PublicPage() {
  const { slug = "home" } = useParams();
  const { data: page, isPending, isError } = usePublishedPage(slug);

  if (isPending) return <p className="muted">Loading…</p>;
  if (isError) return <p>Could not load this page.</p>;
  if (!page) return <NotFound />;

  return <PageRenderer blocks={page.blocks} />;
}
