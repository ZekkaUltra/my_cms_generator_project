import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { entryTitle, validateEntryData } from "@/features/content-types/contentSchemas";
import { useContentType } from "@/features/content-types/hooks";
import type { ContentType, Entry, FieldDefinition } from "@/features/content-types/types";
import { canEdit as canEditRole, useCurrentSite } from "@/features/sites/hooks";
import { isSafeImageUrl } from "@/renderer/safeUrl";
import { ApiError } from "@/shared/lib/apiClient";
import { adminPath } from "@/shared/lib/paths";
import { useUnsavedChangesWarning } from "@/shared/lib/useUnsavedChangesWarning";
import { Button } from "@/shared/ui/Button";
import { toEntryData, toFormValues, type FormValues } from "./entryForm";
import { useCreateEntry, useDeleteEntry, useEntry, useUpdateEntry } from "./hooks";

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

  const create = useCreateEntry(site.subdomain, type.key);
  const update = useUpdateEntry(site.subdomain, entry?.id ?? "");
  const remove = useDeleteEntry(site.subdomain, entry?.id ?? "");
  const busy = create.isPending || update.isPending || remove.isPending;

  const dirty =
    JSON.stringify(values) !== JSON.stringify(toFormValues(type.fields, saved?.data ?? {}));
  const { leaveWithoutAsking } = useUnsavedChangesWarning(dirty && !busy);
  const isPublished = saved?.status === "published";

  function setValue(key: string, value: string | boolean) {
    setValues((all) => ({ ...all, [key]: value }));
    setNotice(null);
    if (!conflict) setError(null);
  }

  function showError(err: unknown) {
    if (err instanceof ApiError && err.status === 409) setConflict(true);
    setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
  }

  async function save(status: Entry["status"]) {
    setError(null);
    setNotice(null);
    // Same rules as the server, checked here for quick feedback.
    const checked = validateEntryData(type.fields, toEntryData(type.fields, values), status === "published");
    if (!checked.success) return setError(checked.error);

    try {
      if (!saved) {
        const created = await create.mutateAsync({ data: checked.data, status });
        leaveWithoutAsking();
        navigate(adminPath(site.subdomain, `/entries/${type.key}/${created.id}`), { replace: true });
        return;
      }
      const result = await update.mutateAsync({
        data: checked.data,
        status,
        updatedAt: saved.updatedAt,
      });
      setSaved(result);
      setValues(toFormValues(type.fields, result.data));
      setNotice(
        status === "published"
          ? "Published. It’s now available through the public API."
          : isPublished
            ? "Unpublished. It’s a draft again."
            : "Draft saved.",
      );
    } catch (err) {
      showError(err);
    }
  }

  async function handleDelete() {
    if (!saved) return;
    if (!window.confirm("Delete this entry? This can’t be undone.")) return;
    setError(null);
    try {
      await remove.mutateAsync();
      leaveWithoutAsking();
      navigate(listPath);
    } catch (err) {
      showError(err);
    }
  }

  async function loadLatest() {
    const latest = await reload();
    if (latest) {
      setSaved(latest);
      setValues(toFormValues(type.fields, latest.data));
    }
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
            {type.name} ·{" "}
            <span className={`badge badge-${isPublished ? "published" : "draft"}`}>
              {isPublished ? "published" : "draft · not public"}
            </span>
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
                Delete
              </Button>
            )}
            <Button
              variant="secondary"
              onClick={() => void save("draft")}
              disabled={busy || (!isPublished && !dirty && !!saved)}
            >
              {isPublished ? "Unpublish" : "Save draft"}
            </Button>
            <Button
              onClick={() => void save("published")}
              disabled={busy || (isPublished && !dirty)}
            >
              {isPublished ? "Save changes" : "Publish"}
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
    </div>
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
