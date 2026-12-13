import { Link } from "react-router";
import { usePages } from "../hooks/usePages";

/** Admin screen: lists all pages, drafts included. */
export default function PagesListPage() {
  const { data: pages, isPending, isError } = usePages();

  return (
    <div>
      <h1>Pages</h1>
      {isPending && <p className="muted">Loading…</p>}
      {isError && <p>Could not load pages.</p>}
      {pages && (
        <table className="table">
          <thead>
            <tr>
              <th>Title</th>
              <th>URL</th>
              <th>Status</th>
              <th>Updated</th>
            </tr>
          </thead>
          <tbody>
            {pages.map((page) => (
              <tr key={page.id}>
                <td>
                  <Link to={`/admin/pages/${page.slug}`}>{page.title}</Link>
                </td>
                <td>/{page.slug}</td>
                <td>
                  <span className={`badge badge-${page.status}`}>{page.status}</span>
                </td>
                <td>{new Date(page.updatedAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
