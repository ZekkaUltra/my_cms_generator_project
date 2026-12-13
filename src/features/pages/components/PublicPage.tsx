import { useParams } from "react-router";
import { PageRenderer } from "@/renderer/PageRenderer";
import { NotFound } from "@/shared/ui/NotFound";
import { usePage } from "../hooks/usePages";

/** Public-facing page: `/` shows "home", `/:slug` shows any published page. */
export function PublicPage() {
  const { slug = "home" } = useParams();
  const { data: page, isPending, isError } = usePage(slug);

  if (isPending) return <p className="muted">Loading…</p>;
  if (isError) return <p>Could not load this page.</p>;
  if (!page || page.status !== "published") return <NotFound />;

  return <PageRenderer blocks={page.blocks} />;
}
