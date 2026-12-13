import { useEffect, useState, type ComponentType } from "react";
import { Link, useBlocker, useParams } from "react-router";
import { canEdit as canEditRole, useCurrentSite } from "@/features/sites/hooks";
import { blockLabels } from "@/renderer/blockRegistry";
import { describeIssue, pageDraftSchema } from "@/renderer/blockSchemas";
import { PageRenderer } from "@/renderer/PageRenderer";
import type { Block, BlockType } from "@/renderer/types";
import { ApiError } from "@/shared/lib/apiClient";
import { adminPath } from "@/shared/lib/paths";
import { Button } from "@/shared/ui/Button";
import { blockEditors, type BlockEditorProps } from "../editor/blockEditors";
import { addBlock, moveBlock, removeBlock, updateBlockProps } from "../editor/blockList";
import { useDraftPage, usePublishPage, useSaveDraft } from "../hooks/usePages";
import type { AdminPage } from "../types";

/** Admin screen for one page: edit the draft, preview it, save and publish. */
export default function PageEditorPage() {
  const { slug = "" } = useParams();
  const site = useCurrentSite();
  const { data: page, isPending, isError, refetch } = useDraftPage(site.subdomain, slug);

  if (isPending) return <p className="muted">Loading…</p>;
  if (isError) return <p>Could not load this page.</p>;
  if (!page) return <p>No page with the URL “/{slug}”.</p>;

  // `key` gives each page its own editor state.
  return (
    <PageEditor
      key={page.id}
      page={page}
      reload={async () => (await refetch()).data ?? null}
    />
  );
}

interface PageEditorProps {
  page: AdminPage;
  /** Fetches the latest version from the server. */
  reload: () => Promise<AdminPage | null>;
}

function PageEditor({ page, reload }: PageEditorProps) {
  const site = useCurrentSite();
  const canEdit = canEditRole(site.role);

  // `saved` is the last version the server confirmed; title/blocks are the
  // editor's working copy. They differ while there are unsaved changes.
  const [saved, setSaved] = useState(page);
  const [title, setTitle] = useState(page.title);
  const [blocks, setBlocks] = useState<Block[]>(page.blocks);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const save = useSaveDraft(site.subdomain, page.slug);
  const publish = usePublishPage(site.subdomain, page.slug);
  const busy = save.isPending || publish.isPending;

  const dirty =
    title !== saved.title || JSON.stringify(blocks) !== JSON.stringify(saved.blocks);
  const canPublish = dirty || saved.hasUnpublishedChanges || saved.status !== "published";

  useUnsavedChangesWarning(dirty && !busy);

  /**
   * Every edit goes through here: it clears messages about the previous state
   * (e.g. "Block 2: …" after block 2 was deleted). A conflict warning stays
   * until the user loads the latest version.
   */
  function edit(change: () => void) {
    change();
    setNotice(null);
    if (!conflict) setError(null);
  }

  function adopt(fresh: AdminPage) {
    setSaved(fresh);
    setTitle(fresh.title);
    setBlocks(fresh.blocks);
  }

  function showError(err: unknown) {
    if (err instanceof ApiError && err.status === 409) setConflict(true);
    setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
  }

  /** Validates and saves the draft. Returns the saved page, or null on failure. */
  async function saveDraft(): Promise<AdminPage | null> {
    setError(null);
    setNotice(null);
    const parsed = pageDraftSchema.safeParse({ title, blocks });
    if (!parsed.success) {
      setError(describeIssue(parsed.error));
      return null;
    }
    try {
      const result = await save.mutateAsync({ ...parsed.data, updatedAt: saved.updatedAt });
      adopt(result);
      setNotice("Draft saved. Visitors don’t see it until you publish.");
      return result;
    } catch (err) {
      showError(err);
      return null;
    }
  }

  async function saveAndPublish() {
    if (dirty && !(await saveDraft())) return;
    setError(null);
    try {
      adopt(await publish.mutateAsync());
      setNotice("Published. Visitors now see this version.");
    } catch (err) {
      showError(err);
    }
  }

  async function loadLatest() {
    const latest = await reload();
    if (latest) adopt(latest);
    setConflict(false);
    setError(null);
    setNotice(null);
  }

  const liveUrl = saved.slug === "home" ? "/" : `/${saved.slug}`;

  return (
    <div>
      <p>
        <Link to={adminPath(site.subdomain, "/pages")}>← All pages</Link>
      </p>

      <div className="editor-toolbar">
        <div>
          <h1>{saved.title}</h1>
          <p className="muted">
            <StatusBadge page={saved} dirty={dirty} /> /{saved.slug}
            {saved.status === "published" && (
              <>
                {" · "}
                <a href={liveUrl} target="_blank" rel="noreferrer">
                  View live page ↗
                </a>
              </>
            )}
          </p>
        </div>
        {canEdit && (
          <div className="editor-actions">
            {dirty && <span className="unsaved">Unsaved changes</span>}
            <Button variant="secondary" onClick={() => void saveDraft()} disabled={!dirty || busy}>
              {save.isPending ? "Saving…" : "Save draft"}
            </Button>
            <Button onClick={() => void saveAndPublish()} disabled={!canPublish || busy}>
              {publish.isPending ? "Publishing…" : dirty ? "Save & publish" : "Publish"}
            </Button>
          </div>
        )}
      </div>

      {!canEdit && <p className="notice">You can view this page, but your role can’t edit it.</p>}
      {error && (
        <p className="form-error" role="alert">
          {error}{" "}
          {conflict && (
            <Button variant="secondary" onClick={() => void loadLatest()}>
              Load latest version (discards your changes)
            </Button>
          )}
        </p>
      )}
      {notice && !error && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}

      <div className="editor">
        <fieldset className="editor-form" disabled={!canEdit || busy}>
          <div className="field">
            <label htmlFor="page-title">Page title</label>
            <input
              id="page-title"
              value={title}
              maxLength={200}
              onChange={(e) => edit(() => setTitle(e.target.value))}
            />
          </div>

          <h2>Blocks</h2>
          {blocks.length === 0 && <p className="muted">This page has no blocks yet.</p>}
          <ol className="block-list">
            {blocks.map((block, index) => (
              <BlockCard
                key={block.id}
                block={block}
                index={index}
                count={blocks.length}
                onMove={(direction) => edit(() => setBlocks((b) => moveBlock(b, index, direction)))}
                onRemove={() => edit(() => setBlocks((b) => removeBlock(b, index)))}
                onChange={(props) => edit(() => setBlocks((b) => updateBlockProps(b, index, props)))}
              />
            ))}
          </ol>

          <div className="add-block">
            <span>Add a block:</span>
            {(Object.keys(blockLabels) as BlockType[]).map((type) => (
              <Button
                key={type}
                variant="secondary"
                onClick={() => edit(() => setBlocks((b) => addBlock(b, type)))}
              >
                + {blockLabels[type]}
              </Button>
            ))}
          </div>
        </fieldset>

        <section className="editor-preview" aria-label="Preview">
          <h2>Preview</h2>
          <div className="preview-frame">
            <PageRenderer blocks={blocks} />
          </div>
        </section>
      </div>
    </div>
  );
}

interface BlockCardProps {
  block: Block;
  index: number;
  count: number;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
  onChange: (props: Block["props"]) => void;
}

function BlockCard({ block, index, count, onMove, onRemove, onChange }: BlockCardProps) {
  const Editor = blockEditors[block.type] as ComponentType<BlockEditorProps<Block["props"]>>;
  const label = blockLabels[block.type];
  const position = `${label} (block ${index + 1})`;

  return (
    <li className="block-card">
      <div className="block-card-header">
        <strong>
          {index + 1}. {label}
        </strong>
        <div className="block-card-actions">
          <button
            type="button"
            aria-label={`Move ${position} up`}
            disabled={index === 0}
            onClick={() => onMove(-1)}
          >
            ↑
          </button>
          <button
            type="button"
            aria-label={`Move ${position} down`}
            disabled={index === count - 1}
            onClick={() => onMove(1)}
          >
            ↓
          </button>
          <button type="button" aria-label={`Delete ${position}`} onClick={onRemove}>
            ✕
          </button>
        </div>
      </div>
      <Editor props={block.props} onChange={onChange} />
    </li>
  );
}

function StatusBadge({ page, dirty }: { page: AdminPage; dirty: boolean }) {
  if (page.status !== "published") {
    return <span className="badge badge-draft">draft · not visible to visitors</span>;
  }
  if (dirty || page.hasUnpublishedChanges) {
    return <span className="badge badge-changed">published · changes not live yet</span>;
  }
  return <span className="badge badge-published">published</span>;
}

/** Asks before leaving the page (in-app link or closing the tab) with unsaved changes. */
function useUnsavedChangesWarning(active: boolean) {
  const blocker = useBlocker(active);

  useEffect(() => {
    if (blocker.state !== "blocked") return;
    if (window.confirm("You have unsaved changes. Leave without saving?")) blocker.proceed();
    else blocker.reset();
  }, [blocker]);

  useEffect(() => {
    if (!active) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [active]);
}
