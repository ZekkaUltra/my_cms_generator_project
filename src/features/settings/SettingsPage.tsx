import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { renameSiteSchema } from "@/features/auth/authSchemas";
import { useCurrentSite } from "@/features/sites/hooks";
import type { SiteSummary } from "@/features/sites/types";
import { describeIssue } from "@/renderer/blockSchemas";
import { ApiError } from "@/shared/lib/apiClient";
import { Button } from "@/shared/ui/Button";
import { useDeleteSite, useForgetSite, useLeaveSite, useRenameSite } from "./hooks";
import { MembersSection } from "./MembersSection";
import { roleDescriptions, roleLabels } from "./roles";

const message = (err: unknown, fallback: string) =>
  err instanceof ApiError ? err.message : fallback;

/** Admin screen: site name, members and roles, leaving or deleting the site. */
export default function SettingsPage() {
  const site = useCurrentSite();
  const isAdmin = site.role === "admin";

  return (
    <div className="settings">
      <h1>Settings</h1>
      {isAdmin ? (
        <>
          <SiteNameSection site={site} />
          <MembersSection site={site.subdomain} />
        </>
      ) : (
        <p className="notice">
          Your role on this site is <strong>{roleLabels[site.role]}</strong>:{" "}
          {roleDescriptions[site.role].toLowerCase()} Only admins can change the site’s settings
          and members.
        </p>
      )}
      <LeaveSection site={site} />
      {isAdmin && <DeleteSection site={site} />}
    </div>
  );
}

function SiteNameSection({ site }: { site: SiteSummary }) {
  const rename = useRenameSite(site.subdomain);
  const [name, setName] = useState(site.name);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const parsed = renameSiteSchema.safeParse({ siteName: name });
    if (!parsed.success) return setError(describeIssue(parsed.error));
    try {
      const result = await rename.mutateAsync(parsed.data.siteName);
      setName(result.name);
      setNotice("Saved.");
    } catch (err) {
      setError(message(err, "Could not rename the site."));
    }
  }

  return (
    <section className="settings-section" aria-labelledby="site-name-title">
      <h2 id="site-name-title">Site name</h2>
      <form onSubmit={handleSubmit} noValidate>
        <div className="new-page-fields">
          <div className="field">
            <label htmlFor="site-name">Name</label>
            <input
              id="site-name"
              value={name}
              maxLength={100}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
                setNotice(null);
              }}
            />
          </div>
          <Button type="submit" disabled={rename.isPending || name.trim() === site.name}>
            {rename.isPending ? "Saving…" : "Save"}
          </Button>
        </div>
        <p className="muted">
          The site’s address, /sites/{site.subdomain}, can’t be changed.
        </p>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
      </form>
    </section>
  );
}

function LeaveSection({ site }: { site: SiteSummary }) {
  const navigate = useNavigate();
  const leave = useLeaveSite(site.subdomain);
  const forgetSite = useForgetSite();
  const [error, setError] = useState<string | null>(null);

  async function handleLeave() {
    if (!window.confirm(`Leave “${site.name}”? You lose access to its admin.`)) return;
    setError(null);
    try {
      await leave.mutateAsync();
      navigate("/admin");
      forgetSite(site.subdomain);
    } catch (err) {
      setError(message(err, "Could not leave the site."));
    }
  }

  return (
    <section className="settings-section" aria-labelledby="leave-title">
      <h2 id="leave-title">Leave this site</h2>
      <p className="muted">
        You lose access to this site’s admin. The site and its content stay. An admin can invite
        you again.
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <Button variant="secondary" onClick={() => void handleLeave()} disabled={leave.isPending}>
        {leave.isPending ? "Leaving…" : "Leave site"}
      </Button>
    </section>
  );
}

function DeleteSection({ site }: { site: SiteSummary }) {
  const navigate = useNavigate();
  const remove = useDeleteSite(site.subdomain);
  const forgetSite = useForgetSite();
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await remove.mutateAsync();
      navigate("/admin");
      forgetSite(site.subdomain);
    } catch (err) {
      setError(message(err, "Could not delete the site."));
    }
  }

  return (
    <section className="settings-section danger-zone" aria-labelledby="delete-title">
      <h2 id="delete-title">Delete this site</h2>
      <p>
        This deletes the site for good, with all its pages, entries and members. It can’t be
        undone.
      </p>
      <form onSubmit={handleSubmit}>
        <div className="new-page-fields">
          <div className="field">
            <label htmlFor="delete-confirm">
              Type the site’s address, <strong>{site.subdomain}</strong>, to confirm
            </label>
            <input
              id="delete-confirm"
              value={typed}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              onChange={(e) => setTyped(e.target.value)}
            />
          </div>
          <Button
            type="submit"
            variant="secondary"
            className="btn-danger"
            disabled={typed !== site.subdomain || remove.isPending}
          >
            {remove.isPending ? "Deleting…" : "Delete site"}
          </Button>
        </div>
      </form>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
