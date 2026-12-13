import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { canEdit, useCurrentSite } from "@/features/sites/hooks";
import { describeIssue, newPageSchema, slugify } from "@/renderer/blockSchemas";
import { ApiError } from "@/shared/lib/apiClient";
import { adminPath } from "@/shared/lib/paths";
import { Button } from "@/shared/ui/Button";
import { useCreatePage, usePages } from "../hooks/usePages";
import type { AdminPage } from "../types";

/** Admin screen: lists all pages, drafts included, and creates new ones. */
export default function PagesListPage() {
  const site = useCurrentSite();
  const { data: pages, isPending, isError } = usePages(site.subdomain);

  return (
    <div>
      <h1>Pages</h1>
      {canEdit(site.role) && <NewPageForm site={site.subdomain} />}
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
                  <Link to={adminPath(site.subdomain, `/pages/${page.slug}`)}>{page.title}</Link>
                </td>
                <td>/{page.slug}</td>
                <td>
                  <Status page={page} />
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

function Status({ page }: { page: AdminPage }) {
  return (
    <>
      <span className={`badge badge-${page.status}`}>{page.status}</span>
      {page.status === "published" && page.hasUnpublishedChanges && (
        <span className="muted"> · unpublished changes</span>
      )}
    </>
  );
}

function NewPageForm({ site }: { site: string }) {
  const navigate = useNavigate();
  const createPage = useCreatePage(site);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  // The URL follows the title until the user edits the URL themselves.
  const [slugEdited, setSlugEdited] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const parsed = newPageSchema.safeParse({ title, slug });
    if (!parsed.success) {
      setError(describeIssue(parsed.error));
      return;
    }
    try {
      const page = await createPage.mutateAsync(parsed.data);
      navigate(adminPath(site, `/pages/${page.slug}`));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the page.");
    }
  }

  return (
    <form className="new-page" onSubmit={handleSubmit}>
      <h2>New page</h2>
      <div className="new-page-fields">
        <div className="field">
          <label htmlFor="new-page-title">Title</label>
          <input
            id="new-page-title"
            value={title}
            maxLength={200}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugEdited) setSlug(slugify(e.target.value));
            }}
          />
        </div>
        <div className="field">
          <label htmlFor="new-page-slug">URL</label>
          <div className="slug-input">
            <span className="muted">/</span>
            <input
              id="new-page-slug"
              value={slug}
              maxLength={100}
              onChange={(e) => {
                setSlug(e.target.value);
                setSlugEdited(true);
              }}
            />
          </div>
        </div>
        <Button type="submit" disabled={createPage.isPending}>
          {createPage.isPending ? "Creating…" : "Create page"}
        </Button>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
