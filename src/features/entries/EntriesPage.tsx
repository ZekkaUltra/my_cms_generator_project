import { Link, Navigate, NavLink, useParams } from "react-router";
import { entryLayout, entryTitle } from "@/features/content-types/contentSchemas";
import { useContentTypes } from "@/features/content-types/hooks";
import type { ContentType } from "@/features/content-types/types";
import { canEdit, useCurrentSite } from "@/features/sites/hooks";
import { adminPath } from "@/shared/lib/paths";
import { useEntries } from "./hooks";

/** Admin screen: the entries of one content type, with tabs to switch type. */
export default function EntriesPage() {
  const site = useCurrentSite();
  const { type: typeKey } = useParams();
  const { data: types, isPending, isError } = useContentTypes(site.subdomain);

  if (isPending) return <p className="muted">Loading…</p>;
  if (isError) return <p>Could not load entries.</p>;

  if (types.length === 0) {
    return (
      <div>
        <h1>Entries</h1>
        <p className="muted">
          Entries are pieces of content, such as articles or products. First create a{" "}
          <Link to={adminPath(site.subdomain, "/content-types")}>content type</Link> to describe
          them.
        </p>
      </div>
    );
  }

  // /entries without a type: show the first one.
  if (!typeKey) {
    return <Navigate to={adminPath(site.subdomain, `/entries/${types[0].key}`)} replace />;
  }
  const type = types.find((t) => t.key === typeKey);

  return (
    <div>
      <div className="editor-toolbar">
        <h1>Entries</h1>
        {type && canEdit(site.role) && (
          <Link
            to={adminPath(site.subdomain, `/entries/${type.key}/new`)}
            className="btn btn-primary"
          >
            New {type.name.toLowerCase()}
          </Link>
        )}
      </div>
      <nav className="tabs" aria-label="Content types">
        {types.map((t) => (
          <NavLink key={t.id} to={adminPath(site.subdomain, `/entries/${t.key}`)}>
            {t.name} <span className="muted">({t.entryCount})</span>
          </NavLink>
        ))}
      </nav>
      {type ? (
        <EntryTable site={site.subdomain} type={type} />
      ) : (
        <p>No content type with the key “{typeKey}”.</p>
      )}
    </div>
  );
}

function EntryTable({ site, type }: { site: string; type: ContentType }) {
  const { data: entries, isPending, isError } = useEntries(site, type.key);

  if (isPending) return <p className="muted">Loading…</p>;
  if (isError) return <p>Could not load entries.</p>;
  if (entries.length === 0) return <p className="muted">No entries yet.</p>;

  return (
    <table className="table">
      <thead>
        <tr>
          <th>{entryLayout(type.fields).title?.label ?? "Entry"}</th>
          <th>Status</th>
          <th>Updated</th>
        </tr>
      </thead>
      <tbody>
        {entries.map((entry) => (
          <tr key={entry.id}>
            <td>
              <Link to={adminPath(site, `/entries/${type.key}/${entry.id}`)}>
                {entryTitle(type.fields, entry.data)}
              </Link>
            </td>
            <td>
              <span className={`badge badge-${entry.status}`}>{entry.status}</span>
              {entry.status === "published" && entry.hasUnpublishedChanges && (
                <span className="muted"> · unpublished changes</span>
              )}
            </td>
            <td>{new Date(entry.updatedAt).toLocaleDateString()}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
