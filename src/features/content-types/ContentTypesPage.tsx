import { Link } from "react-router";
import { useCurrentSite } from "@/features/sites/hooks";
import { adminPath } from "@/shared/lib/paths";
import { useContentTypes } from "./hooks";

/** Admin screen: the site's content types. */
export default function ContentTypesPage() {
  const site = useCurrentSite();
  const { data: types, isPending, isError } = useContentTypes(site.subdomain);
  const isAdmin = site.role === "admin";

  return (
    <div>
      <div className="editor-toolbar">
        <div>
          <h1>Content types</h1>
          <p className="muted">
            A content type is the shape of a kind of content. For example, an Article has a
            title, a body and an image.
          </p>
        </div>
        {isAdmin && (
          <Link to={adminPath(site.subdomain, "/content-types/new")} className="btn btn-primary">
            New content type
          </Link>
        )}
      </div>
      {isPending && <p className="muted">Loading…</p>}
      {isError && <p>Could not load content types.</p>}
      {types?.length === 0 && <p className="muted">No content types yet.</p>}
      {types && types.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Key</th>
              <th>Fields</th>
              <th>Entries</th>
            </tr>
          </thead>
          <tbody>
            {types.map((type) => (
              <tr key={type.id}>
                <td>
                  <Link to={adminPath(site.subdomain, `/content-types/${type.key}`)}>
                    {type.name}
                  </Link>
                </td>
                <td>{type.key}</td>
                <td>{type.fields.map((f) => f.label).join(", ")}</td>
                <td>
                  <Link to={adminPath(site.subdomain, `/entries/${type.key}`)}>
                    {type.entryCount} {type.entryCount === 1 ? "entry" : "entries"}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
