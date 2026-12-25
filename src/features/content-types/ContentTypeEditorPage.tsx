import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useCurrentSite } from "@/features/sites/hooks";
import { describeIssue } from "@/renderer/blockSchemas";
import { ApiError } from "@/shared/lib/apiClient";
import { adminPath } from "@/shared/lib/paths";
import { useUnsavedChangesWarning } from "@/shared/lib/useUnsavedChangesWarning";
import { Button } from "@/shared/ui/Button";
import {
  MAX_FIELDS,
  contentTypeKeyFromName,
  contentTypeUpdateSchema,
  fieldKeyFromLabel,
  newContentTypeSchema,
} from "./contentSchemas";
import {
  useContentType,
  useCreateContentType,
  useDeleteContentType,
  useUpdateContentType,
} from "./hooks";
import {
  FIELD_ROLES,
  FIELD_TYPES,
  fieldRoleLabels,
  fieldTypeLabels,
  roleFieldType,
  type ContentType,
  type FieldDefinition,
  type FieldRole,
  type FieldType,
} from "./types";

/** Admin screen: create a content type (`/new`) or edit one (`/:key`). */
export default function ContentTypeEditorPage() {
  const { key } = useParams();
  return key ? <EditContentType typeKey={key} /> : <ContentTypeForm />;
}

function EditContentType({ typeKey }: { typeKey: string }) {
  const site = useCurrentSite();
  const { data: type, isPending, isError } = useContentType(site.subdomain, typeKey);

  if (isPending) return <p className="muted">Loading…</p>;
  if (isError) return <p>Could not load this content type.</p>;
  if (!type) return <p>No content type with the key “{typeKey}”.</p>;
  // `key` gives each content type its own form state.
  return <ContentTypeForm key={type.id} existing={type} />;
}

/** A field being edited. `id` only identifies the row on screen. */
interface FieldRow extends FieldDefinition {
  id: string;
  /** True while the key still follows the label (new fields only). */
  autoKey: boolean;
}

const newRow = (): FieldRow => ({
  id: crypto.randomUUID(),
  key: "",
  label: "",
  type: "text",
  required: false,
  autoKey: true,
});

const toRows = (fields: FieldDefinition[]): FieldRow[] =>
  fields.map((field) => ({ ...field, id: crypto.randomUUID(), autoKey: false }));

const toFields = (rows: FieldRow[]): FieldDefinition[] =>
  rows.map(({ key, label, type, required, role }) => ({
    key,
    label,
    type,
    required,
    // Only stored when set, and only if it still fits the field's type.
    ...(role && roleFieldType[role] === type ? { role } : {}),
  }));

function ContentTypeForm({ existing }: { existing?: ContentType }) {
  const site = useCurrentSite();
  const navigate = useNavigate();
  const isAdmin = site.role === "admin";
  const listPath = adminPath(site.subdomain, "/content-types");

  const [name, setName] = useState(existing?.name ?? "");
  const [key, setKey] = useState(existing?.key ?? "");
  const [keyEdited, setKeyEdited] = useState(false);
  const [listed, setListed] = useState(existing?.listed ?? true);
  const [rows, setRows] = useState<FieldRow[]>(() =>
    existing ? toRows(existing.fields) : [{ ...newRow(), label: "Title", key: "title", required: true }],
  );
  const [savedSnapshot, setSavedSnapshot] = useState(() => snapshot(name, listed, rows));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const create = useCreateContentType(site.subdomain);
  const update = useUpdateContentType(site.subdomain, existing?.key ?? "");
  const remove = useDeleteContentType(site.subdomain, existing?.key ?? "");
  const busy = create.isPending || update.isPending || remove.isPending;

  const dirty = existing
    ? snapshot(name, listed, rows) !== savedSnapshot
    : name !== "" || rows.length > 1;
  const { leaveWithoutAsking } = useUnsavedChangesWarning(dirty && !busy);

  function edit(change: () => void) {
    change();
    setError(null);
    setNotice(null);
  }

  function changeRow(index: number, patch: Partial<FieldRow>) {
    edit(() => setRows((all) => all.map((row, i) => (i === index ? { ...row, ...patch } : row))));
  }

  /** Gives a field a role, taking it away from the field that had it. */
  function setRole(index: number, role: FieldRole | undefined) {
    edit(() =>
      setRows((all) =>
        all.map((row, i) => {
          if (i === index) return { ...row, role };
          return role && row.role === role ? { ...row, role: undefined } : row;
        }),
      ),
    );
  }

  function moveRow(index: number, direction: -1 | 1) {
    edit(() =>
      setRows((all) => {
        const target = index + direction;
        if (target < 0 || target >= all.length) return all;
        const next = [...all];
        [next[index], next[target]] = [next[target], next[index]];
        return next;
      }),
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const fields = toFields(rows);
    try {
      if (existing) {
        const parsed = contentTypeUpdateSchema.safeParse({ name, fields, listed });
        if (!parsed.success) return setError(describeFieldIssue(parsed.error));
        const saved = await update.mutateAsync(parsed.data);
        setSavedSnapshot(snapshot(saved.name, saved.listed, rows));
        setNotice("Saved.");
      } else {
        const parsed = newContentTypeSchema.safeParse({ key, name, fields, listed });
        if (!parsed.success) return setError(describeFieldIssue(parsed.error));
        await create.mutateAsync(parsed.data);
        leaveWithoutAsking();
        navigate(listPath);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save. Please try again.");
    }
  }

  async function handleDelete() {
    if (!existing) return;
    if (!window.confirm(`Delete the content type “${existing.name}”? This can’t be undone.`)) return;
    setError(null);
    try {
      await remove.mutateAsync();
      leaveWithoutAsking();
      navigate(listPath);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete. Please try again.");
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <p>
        <Link to={listPath}>← All content types</Link>
      </p>
      <div className="editor-toolbar">
        <h1>{existing ? existing.name : "New content type"}</h1>
        {isAdmin && (
          <div className="editor-actions">
            {existing && dirty && <span className="unsaved">Unsaved changes</span>}
            {existing && (
              <Button
                variant="secondary"
                className="btn-danger"
                onClick={() => void handleDelete()}
                disabled={busy || existing.entryCount > 0}
                title={existing.entryCount > 0 ? "Delete its entries first" : undefined}
              >
                Delete
              </Button>
            )}
            <Button type="submit" disabled={busy || (existing && !dirty)}>
              {busy ? "Saving…" : existing ? "Save" : "Create content type"}
            </Button>
          </div>
        )}
      </div>

      {!isAdmin && <p className="notice">Only the site’s admins can change content types.</p>}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {notice && !error && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}

      <fieldset className="editor-form content-type-form" disabled={!isAdmin || busy}>
        <div className="new-page-fields">
          <div className="field">
            <label htmlFor="type-name">Name</label>
            <input
              id="type-name"
              value={name}
              maxLength={100}
              placeholder="Article"
              onChange={(e) =>
                edit(() => {
                  setName(e.target.value);
                  if (!existing && !keyEdited) setKey(contentTypeKeyFromName(e.target.value));
                })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="type-key">Key</label>
            <input
              id="type-key"
              value={key}
              maxLength={50}
              placeholder="article"
              disabled={!!existing}
              aria-describedby="type-key-hint"
              onChange={(e) =>
                edit(() => {
                  setKey(e.target.value);
                  setKeyEdited(true);
                })
              }
            />
            <small id="type-key-hint" className="muted">
              Used in the API. It can’t be changed later.
            </small>
          </div>
        </div>

        <label className="checkbox">
          <input
            type="checkbox"
            checked={listed}
            onChange={(e) => edit(() => setListed(e.target.checked))}
          />
          Give this type a page on the site, linked from the menu
        </label>
        <p className="muted">
          The page lists the published entries, at /sites/{site.subdomain}/{key || "…"}. It
          appears once an entry is published. Without it, entries only show where a page has a
          “List of entries” block.
        </p>

        <h2>Fields</h2>
        <p className="muted">
          “Shown as” says how a field is used on the entry’s page and in lists: as its title, its
          cover image or its main text. Without a choice, the first text, image and long text
          fields are used.
        </p>
        {existing && existing.entryCount > 0 && (
          <p className="muted">
            This type has {existing.entryCount} {existing.entryCount === 1 ? "entry" : "entries"}.
            If you remove a field or change its key, its existing values are hidden.
          </p>
        )}
        <ol className="block-list">
          {rows.map((row, index) => (
            <li key={row.id} className="block-card">
              <div className="field-row">
                <div className="field">
                  <label htmlFor={`label-${row.id}`}>Label</label>
                  <input
                    id={`label-${row.id}`}
                    value={row.label}
                    maxLength={100}
                    onChange={(e) =>
                      changeRow(index, {
                        label: e.target.value,
                        ...(row.autoKey ? { key: fieldKeyFromLabel(e.target.value) } : {}),
                      })
                    }
                  />
                </div>
                <div className="field">
                  <label htmlFor={`key-${row.id}`}>Key</label>
                  <input
                    id={`key-${row.id}`}
                    value={row.key}
                    maxLength={50}
                    onChange={(e) => changeRow(index, { key: e.target.value, autoKey: false })}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`type-${row.id}`}>Type</label>
                  <select
                    id={`type-${row.id}`}
                    value={row.type}
                    onChange={(e) => {
                      const type = e.target.value as FieldType;
                      // A role only fits one type: drop it if the type changes.
                      const keepsRole = row.role && roleFieldType[row.role] === type;
                      changeRow(index, { type, role: keepsRole ? row.role : undefined });
                    }}
                  >
                    {FIELD_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {fieldTypeLabels[type]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor={`role-${row.id}`}>Shown as</label>
                  <select
                    id={`role-${row.id}`}
                    value={row.role ?? ""}
                    onChange={(e) => setRole(index, (e.target.value || undefined) as FieldRole | undefined)}
                  >
                    <option value="">Ordinary field</option>
                    {FIELD_ROLES.filter((role) => roleFieldType[role] === row.type).map((role) => (
                      <option key={role} value={role}>
                        {fieldRoleLabels[role]}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={row.required}
                    onChange={(e) => changeRow(index, { required: e.target.checked })}
                  />
                  Required
                </label>
                <div className="block-card-actions">
                  <button
                    type="button"
                    aria-label={`Move field ${index + 1} up`}
                    disabled={index === 0}
                    onClick={() => moveRow(index, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`Move field ${index + 1} down`}
                    disabled={index === rows.length - 1}
                    onClick={() => moveRow(index, 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove field ${index + 1}`}
                    disabled={rows.length === 1}
                    onClick={() => edit(() => setRows((all) => all.filter((_, i) => i !== index)))}
                  >
                    ✕
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ol>
        <Button
          variant="secondary"
          disabled={rows.length >= MAX_FIELDS}
          onClick={() => edit(() => setRows((all) => [...all, newRow()]))}
        >
          + Add field
        </Button>
      </fieldset>
    </form>
  );
}

/** What "saved" looks like, to tell whether the form has unsaved changes. */
function snapshot(name: string, listed: boolean, rows: FieldRow[]): string {
  return JSON.stringify({ name, listed, fields: toFields(rows) });
}

/** First validation problem, e.g. "Field 2: Field label is required". */
function describeFieldIssue(error: Parameters<typeof describeIssue>[0]): string {
  const issue = error.issues[0];
  const [first, index] = issue?.path ?? [];
  if (issue && first === "fields" && typeof index === "number") {
    return `Field ${index + 1}: ${issue.message}`;
  }
  return describeIssue(error);
}
