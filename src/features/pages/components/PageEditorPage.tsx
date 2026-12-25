import { useState, type ComponentType } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { canEdit as canEditRole, useCurrentSite } from "@/features/sites/hooks";
import { blockLabels } from "@/renderer/blockRegistry";
import { describeIssue, pageDraftSchema } from "@/renderer/blockSchemas";
import { PageRenderer } from "@/renderer/PageRenderer";
import type { Block, BlockType } from "@/renderer/types";
import { ApiError } from "@/shared/lib/apiClient";
import { adminPath, sitePath } from "@/shared/lib/paths";
import { useUnsavedChangesWarning } from "@/shared/lib/useUnsavedChangesWarning";
import { Button } from "@/shared/ui/Button";
import { blockEditors, type BlockEditorProps } from "../editor/blockEditors";
import { addBlock, moveBlock, removeBlock, updateBlockProps } from "../editor/blockList";
import { fetchRevision } from "../api";
import {
  useDeletePage,
  useDraftPage,
  usePublishPage,
  useRevisions,
  useSaveDraft,
  useUnpublishPage,
} from "../hooks/usePages";
import type { AdminPage, PageRevisionSummary } from "../types";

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

  const navigate = useNavigate();
  const save = useSaveDraft(site.subdomain, page.slug);
  const publish = usePublishPage(site.subdomain, page.slug);
  const unpublish = useUnpublishPage(site.subdomain, page.slug);
  const remove = useDeletePage(site.subdomain, page.slug);
  const [restoring, setRestoring] = useState(false);
  const busy =
    save.isPending || publish.isPending || unpublish.isPending || remove.isPending || restoring;

  const dirty =
    title !== saved.title || JSON.stringify(blocks) !== JSON.stringify(saved.blocks);
  const canPublish = dirty || saved.hasUnpublishedChanges || saved.status !== "published";

  const { leaveWithoutAsking } = useUnsavedChangesWarning(dirty && !busy);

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

  /** Takes the page offline. Unsaved edits in the form are left alone. */
  async function takeOffline() {
    if (!window.confirm("Unpublish this page? Visitors will see “Page not found” until you publish it again.")) return;
    setError(null);
    setNotice(null);
    try {
      // Only the status changed on the server, so keep the form as it is.
      setSaved(await unpublish.mutateAsync());
      setNotice("Unpublished. Visitors no longer see this page. Its content is kept as a draft.");
    } catch (err) {
      showError(err);
    }
  }

  async function deleteThisPage() {
    const question =
      `Delete the page “${saved.title}”? Its version history is deleted too. This can’t be undone.` +
      (saved.slug === "home" ? "\n\nThis is the site’s home page: its address will show “Page not found”." : "");
    if (!window.confirm(question)) return;
    setError(null);
    try {
      await remove.mutateAsync();
      leaveWithoutAsking();
      navigate(adminPath(site.subdomain, "/pages"));
    } catch (err) {
      showError(err);
    }
  }

  /**
   * Loads a past version into the form as unsaved changes. Nothing is stored
   * until the user saves or publishes, so the usual checks still apply.
   */
  async function restore(revision: PageRevisionSummary) {
    if (dirty && !window.confirm("Replace your unsaved changes with this version?")) return;
    setError(null);
    setNotice(null);
    setRestoring(true);
    try {
      const version = await fetchRevision(site.subdomain, saved.slug, revision.id);
      setTitle(version.title);
      setBlocks(version.blocks);
      const sameAsDraft =
        version.title === saved.title &&
        JSON.stringify(version.blocks) === JSON.stringify(saved.blocks);
      setNotice(
        sameAsDraft
          ? "The saved draft is already identical to this version."
          : `Version of ${formatDateTime(version.createdAt)} loaded into the editor. ` +
              "Save or publish to keep it.",
      );
    } catch (err) {
      showError(err);
    } finally {
      setRestoring(false);
    }
  }

  async function loadLatest() {
    const latest = await reload();
    if (latest) adopt(latest);
    setConflict(false);
    setError(null);
    setNotice(null);
  }

  const liveUrl = sitePath(site.subdomain, saved.slug);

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
            <Button
              variant="secondary"
              className="btn-danger"
              onClick={() => void deleteThisPage()}
              disabled={busy}
            >
              Delete page
            </Button>
            {saved.status === "published" && (
              <Button variant="secondary" onClick={() => void takeOffline()} disabled={busy}>
                {unpublish.isPending ? "Unpublishing…" : "Unpublish"}
              </Button>
            )}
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

      <VersionHistory
        site={site.subdomain}
        slug={saved.slug}
        onRestore={canEdit ? (revision) => void restore(revision) : undefined}
        disabled={busy}
      />
    </div>
  );
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

interface VersionHistoryProps {
  site: string;
  slug: string;
  /** Undefined for people who can't edit: they can only look. */
  onRestore?: (revision: PageRevisionSummary) => void;
  disabled: boolean;
}

/** The versions of the page that were published, newest first. */
function VersionHistory({ site, slug, onRestore, disabled }: VersionHistoryProps) {
  const { data: revisions, isPending, isError } = useRevisions(site, slug);

  return (
    <section className="history" aria-labelledby="history-title">
      <h2 id="history-title">Version history</h2>
      <p className="muted">
        Each time the page is published, that version is kept. Restoring one loads it into the
        editor; nothing changes for visitors until you publish.
      </p>
      {isPending && <p className="muted">Loading…</p>}
      {isError && <p>Could not load the history.</p>}
      {revisions?.length === 0 && <p className="muted">This page has never been published.</p>}
      {revisions && revisions.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th>Published</th>
              <th>Title</th>
              <th>By</th>
              {onRestore && <th />}
            </tr>
          </thead>
          <tbody>
            {revisions.map((revision) => (
              <tr key={revision.id}>
                <td>
                  {formatDateTime(revision.createdAt)}{" "}
                  {revision.isLive && <span className="badge badge-published">live</span>}
                </td>
                <td>{revision.title}</td>
                <td>{revision.createdBy ?? <span className="muted">deleted account</span>}</td>
                {onRestore && (
                  <td>
                    <Button
                      variant="secondary"
                      onClick={() => onRestore(revision)}
                      disabled={disabled}
                      aria-label={`Restore the version of ${formatDateTime(revision.createdAt)}`}
                    >
                      Restore
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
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
