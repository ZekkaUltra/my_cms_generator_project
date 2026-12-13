import { Link, useParams } from "react-router";
import { blockLabels } from "@/renderer/blockRegistry";
import { PageRenderer } from "@/renderer/PageRenderer";
import { useDraftPage } from "../hooks/usePages";

/**
 * Admin screen for one page. For now it lists the page's blocks and shows a
 * live preview; editing forms come next.
 */
export default function PageEditorPage() {
  const { slug = "" } = useParams();
  const { data: page, isPending, isError } = useDraftPage(slug);

  if (isPending) return <p className="muted">Loading…</p>;
  if (isError) return <p>Could not load this page.</p>;
  if (!page) return <p>No page with the URL “/{slug}”.</p>;

  return (
    <div>
      <p>
        <Link to="/admin/pages">← All pages</Link>
      </p>
      <h1>{page.title}</h1>

      <div className="editor">
        <aside className="editor-blocks">
          <h2>Blocks</h2>
          <ol>
            {page.blocks.map((block) => (
              <li key={block.id}>{blockLabels[block.type] ?? block.type}</li>
            ))}
          </ol>
        </aside>

        <section className="editor-preview">
          <h2>Preview</h2>
          <div className="preview-frame">
            <PageRenderer blocks={page.blocks} />
          </div>
        </section>
      </div>
    </div>
  );
}
