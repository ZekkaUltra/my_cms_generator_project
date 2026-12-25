import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { entryTitle, validateEntryData } from "@/features/content-types/contentSchemas";
import { useContentType } from "@/features/content-types/hooks";
import type {
  ContentType,
  Entry,
  EntryRevisionSummary,
  FieldDefinition,
} from "@/features/content-types/types";
import { canEdit as canEditRole, useCurrentSite } from "@/features/sites/hooks";
import { isSafeImageUrl } from "@/renderer/safeUrl";
import { ApiError } from "@/shared/lib/apiClient";
import { adminPath, entryPath } from "@/shared/lib/paths";
import { useUnsavedChangesWarning } from "@/shared/lib/useUnsavedChangesWarning";
import { Button } from "@/shared/ui/Button";
import { toEntryData, toFormValues, type FormValues } from "./entryForm";
import { fetchEntryRevision } from "./api";
import {
  useCreateEntry,
  useDeleteEntry,
  useEntry,
  useEntryRevisions,
  usePublishEntry,
  useSaveEntryDraft,
  useUnpublishEntry,
} from "./hooks";

/** Admin screen: create an entry (`/:type/new`) or edit one (`/:type/:id`). */
export default function EntryEditorPage() {
  const site = useCurrentSite();
  const { type: typeKey = "", id } = useParams();
  const type = useContentType(site.subdomain, typeKey);
  const entry = useEntry(site.subdomain, id);

  if (type.isPending || (id && entry.isPending)) return <p className="muted">Loading…</p>;
  if (type.isError || entry.isError) return <p>Could not load this entry.</p>;
  if (!type.data) return <p>No content type with the key “{typeKey}”.</p>;
  if (id && (!entry.data || entry.data.type !== type.data.key)) return <p>Entry not found.</p>;

  // `key` gives each entry its own form state.
  return (
    <EntryEditor
      key={entry.data?.id ?? "new"}
      type={type.data}
      entry={id ? (entry.data ?? undefined) : undefined}
      reload={async () => (await entry.refetch()).data ?? null}
    />
  );
}

interface EntryEditorProps {
  type: ContentType;
  /** Undefined when creating. */
  entry?: Entry;
  /** Fetches the latest version from the server. */
  reload: () => Promise<Entry | null>;
}

function EntryEditor({ type, entry, reload }: EntryEditorProps) {
  const site = useCurrentSite();
  const navigate = useNavigate();
  const canEdit = canEditRole(site.role);
  const listPath = adminPath(site.subdomain, `/entries/${type.key}`);

  // `saved` is the last version the server confirmed; `values` is the form.
  const [saved, setSaved] = useState(entry);
  const [values, setValues] = useState<FormValues>(() => toFormValues(type.fields, entry?.data ?? {}));
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  const create = useCreateEntry(site.subdomain, type.key);
  const saveDraftMutation = useSaveEntryDraft(site.subdomain, entry?.id ?? "");
  const publish = usePublishEntry(site.subdomain);
  const unpublish = useUnpublishEntry(site.subdomain, entry?.id ?? "");
  const remove = useDeleteEntry(site.subdomain, entry?.id ?? "");
  const saving = create.isPending || saveDraftMutation.isPending;
  const busy =
    saving || publish.isPending || unpublish.isPending || remove.isPending || restoring;

  const dirty =
    JSON.stringify(values) !== JSON.stringify(toFormValues(type.fields, saved?.data ?? {}));
  const { leaveWithoutAsking } = useUnsavedChangesWarning(dirty && !busy);
  const isPublished = saved?.status === "published";
  const canPublish = dirty || !saved || saved.hasUnpublishedChanges || !isPublished;
  const entryPagePath = (id: string) => adminPath(site.subdomain, `/entries/${type.key}/${id}`);

  function setValue(key: string, value: string | boolean) {
    setValues((all) => ({ ...all, [key]: value }));
    setNotice(null);
    if (!conflict) setError(null);
  }

  function adopt(fresh: Entry) {
    setSaved(fresh);
    setValues(toFormValues(type.fields, fresh.data));
  }

  function showError(err: unknown) {
    if (err instanceof ApiError && err.status === 409) setConflict(true);
    setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
  }

  /**
   * Checks the form and stores it as the draft (creating the entry the first
   * time). `publishing` also checks the required fields, before anything is
   * saved. Returns the saved entry, or null on failure.
   */
  async function storeDraft(publishing: boolean): Promise<Entry | null> {
    setError(null);
    setNotice(null);
    // Same rules as the server, checked here for quick feedback.
    const checked = validateEntryData(type.fields, toEntryData(type.fields, values), publishing);
    if (!checked.success) {
      setError(checked.error);
      return null;
    }
    try {
      const result = saved
        ? await saveDraftMutation.mutateAsync({ data: checked.data, updatedAt: saved.updatedAt })
        : await create.mutateAsync(checked.data);
      adopt(result);
      return result;
    } catch (err) {
      showError(err);
      return null;
    }
  }

  async function saveDraft() {
    const wasNew = !saved;
    const result = await storeDraft(false);
    if (!result) return;
    if (wasNew) {
      // A new entry now has an address of its own.
      leaveWithoutAsking();
      navigate(entryPagePath(result.id), { replace: true });
      return;
    }
    setNotice(
      result.status === "published"
        ? "Draft saved. Visitors still see the published version until you publish."
        : "Draft saved.",
    );
  }

  async function saveAndPublish() {
    const wasNew = !saved;
    const draft = dirty || !saved ? await storeDraft(true) : saved;
    if (!draft) return;
    setError(null);
    try {
      const result = await publish.mutateAsync(draft.id);
      adopt(result);
      setNotice("Published. Visitors now see this version.");
      if (wasNew) {
        leaveWithoutAsking();
        navigate(entryPagePath(result.id), { replace: true });
      }
    } catch (err) {
      showError(err);
      // The draft was created but not published: continue on its own address.
      if (wasNew) {
        leaveWithoutAsking();
        navigate(entryPagePath(draft.id), { replace: true });
      }
    }
  }

  /** Takes the entry offline. Unsaved edits in the form are left alone. */
  async function takeOffline() {
    if (!window.confirm("Unpublish this entry? Visitors will no longer see it until you publish it again.")) return;
    setError(null);
    setNotice(null);
    try {
      // Only the status changed on the server, so keep the form as it is.
      setSaved(await unpublish.mutateAsync());
      setNotice("Unpublished. Visitors no longer see this entry. Its content is kept as a draft.");
    } catch (err) {
      showError(err);
    }
  }

  async function handleDelete() {
    if (!saved) return;
    if (!window.confirm("Delete this entry? Its version history is deleted too. This can’t be undone.")) return;
    setError(null);
    try {
      await remove.mutateAsync();
      leaveWithoutAsking();
      navigate(listPath);
    } catch (err) {
      showError(err);
    }
  }

  /**
   * Loads a past version into the form as unsaved changes. Nothing is stored
   * until the user saves or publishes, so the usual checks still apply.
   */
  async function restore(revision: EntryRevisionSummary) {
    if (!saved) return;
    if (dirty && !window.confirm("Replace your unsaved changes with this version?")) return;
    setError(null);
    setNotice(null);
    setRestoring(true);
    try {
      const version = await fetchEntryRevision(site.subdomain, saved.id, revision.id);
      const restored = toFormValues(type.fields, version.data);
      setValues(restored);
      const sameAsDraft =
        JSON.stringify(restored) === JSON.stringify(toFormValues(type.fields, saved.data));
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

  return (
    <div>
      <p>
        <Link to={listPath}>← All {type.name.toLowerCase()} entries</Link>
      </p>
      <div className="editor-toolbar">
        <div>
          <h1>{saved ? entryTitle(type.fields, saved.data) : `New ${type.name.toLowerCase()}`}</h1>
          <p className="muted">
            {type.name} · <StatusBadge entry={saved} dirty={dirty} />
            {saved && isPublished && (
              <>
                {" · "}
                <a
                  href={entryPath(site.subdomain, type.key, saved.id)}
                  target="_blank"
                  rel="noreferrer"
                >
                  View live page ↗
                </a>
              </>
            )}
          </p>
        </div>
        {canEdit && (
          <div className="editor-actions">
            {dirty && <span className="unsaved">Unsaved changes</span>}
            {saved && (
              <Button
                variant="secondary"
                className="btn-danger"
                onClick={() => void handleDelete()}
                disabled={busy}
              >
                Delete entry
              </Button>
            )}
            {isPublished && (
              <Button variant="secondary" onClick={() => void takeOffline()} disabled={busy}>
                {unpublish.isPending ? "Unpublishing…" : "Unpublish"}
              </Button>
            )}
            <Button
              variant="secondary"
              onClick={() => void saveDraft()}
              disabled={busy || (!dirty && !!saved)}
            >
              {saving && !publish.isPending ? "Saving…" : "Save draft"}
            </Button>
            <Button onClick={() => void saveAndPublish()} disabled={busy || !canPublish}>
              {publish.isPending ? "Publishing…" : dirty && saved ? "Save & publish" : "Publish"}
            </Button>
          </div>
        )}
      </div>

      {!canEdit && <p className="notice">You can view this entry, but your role can’t edit it.</p>}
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

      <fieldset className="editor-form entry-form" disabled={!canEdit || busy}>
        {type.fields.map((field) => (
          <FieldInput
            key={field.key}
            field={field}
            value={values[field.key] ?? ""}
            onChange={(value) => setValue(field.key, value)}
          />
        ))}
      </fieldset>

      {saved && (
        <VersionHistory
          site={site.subdomain}
          entryId={saved.id}
          onRestore={canEdit ? (revision) => void restore(revision) : undefined}
          disabled={busy}
        />
      )}
    </div>
  );
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function StatusBadge({ entry, dirty }: { entry: Entry | undefined; dirty: boolean }) {
  if (entry?.status !== "published") {
    return <span className="badge badge-draft">draft · not visible to visitors</span>;
  }
  if (dirty || entry.hasUnpublishedChanges) {
    return <span className="badge badge-changed">published · changes not live yet</span>;
  }
  return <span className="badge badge-published">published</span>;
}

interface VersionHistoryProps {
  site: string;
  entryId: string;
  /** Undefined for people who can't edit: they can only look. */
  onRestore?: (revision: EntryRevisionSummary) => void;
  disabled: boolean;
}

/** The versions of the entry that were published, newest first. */
function VersionHistory({ site, entryId, onRestore, disabled }: VersionHistoryProps) {
  const { data: revisions, isPending, isError } = useEntryRevisions(site, entryId);

  return (
    <section className="history" aria-labelledby="history-title">
      <h2 id="history-title">Version history</h2>
      <p className="muted">
        Each time the entry is published, that version is kept. Restoring one loads it into the
        editor; nothing changes for visitors until you publish.
      </p>
      {isPending && <p className="muted">Loading…</p>}
      {isError && <p>Could not load the history.</p>}
      {revisions?.length === 0 && <p className="muted">This entry has never been published.</p>}
      {revisions && revisions.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th>Published</th>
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

interface FieldInputProps {
  field: FieldDefinition;
  value: string | boolean;
  onChange: (value: string | boolean) => void;
}

/** The input for one field, chosen by the field's type. */
function FieldInput({ field, value, onChange }: FieldInputProps) {
  const id = `field-${field.key}`;
  const text = typeof value === "string" ? value : "";

  if (field.type === "boolean") {
    return (
      <label className="checkbox">
        <input type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
        {field.label}
      </label>
    );
  }

  const label = (
    <label htmlFor={id}>
      {field.label}
      {field.required && <span className="muted"> (required to publish)</span>}
    </label>
  );
  const common = { id, value: text, onChange: (e: { target: { value: string } }) => onChange(e.target.value) };

  switch (field.type) {
    case "richtext":
      return (
        <div className="field">
          {label}
          <textarea {...common} rows={8} maxLength={50_000} />
        </div>
      );
    case "number":
      return (
        <div className="field">
          {label}
          <input {...common} type="number" step="any" />
        </div>
      );
    case "date":
      return (
        <div className="field">
          {label}
          <input {...common} type="date" />
        </div>
      );
    case "media":
      return (
        <div className="field">
          {label}
          <input {...common} type="url" maxLength={2000} placeholder="https://…" />
          <small className="muted">Starts with https:// or /</small>
          {isSafeImageUrl(text) && (
            // `key` shows the preview again after the URL changes; a URL that
            // isn't an image hides it.
            <img
              key={text}
              className="image-preview"
              src={text}
              alt=""
              onError={(e) => (e.currentTarget.hidden = true)}
            />
          )}
        </div>
      );
    default:
      return (
        <div className="field">
          {label}
          <input {...common} maxLength={500} />
        </div>
      );
  }
}
