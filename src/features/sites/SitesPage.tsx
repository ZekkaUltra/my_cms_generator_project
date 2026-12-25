import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "@/features/auth/authContext";
import { VerifyEmailBanner } from "@/features/auth/VerifyEmailBanner";
import { newSiteSchema } from "@/features/auth/authSchemas";
import { SiteFields, useSiteFields } from "@/features/auth/SiteFields";
import { describeIssue } from "@/renderer/blockSchemas";
import { ApiError } from "@/shared/lib/apiClient";
import { adminPath, sitePath } from "@/shared/lib/paths";
import { Button } from "@/shared/ui/Button";
import { useAnswerInvitation } from "@/features/settings/hooks";
import { roleLabels } from "@/features/settings/roles";
import { useCreateSite } from "./hooks";
import type { SiteSummary } from "./types";

/** /admin: the sites the user belongs to, and a form to create another. */
export default function SitesPage() {
  const { user, logout } = useAuth();
  const sites = user?.sites ?? [];

  return (
    <div className="sites-page">
      <header className="sites-header">
        <h1>Your sites</h1>
        <span className="muted">
          {user?.name} · <Link to="/account">Account</Link> ·{" "}
          <button type="button" className="link-button" onClick={() => void logout()}>
            Log out
          </button>
        </span>
      </header>
      <VerifyEmailBanner />
      {user && user.invitations.length > 0 && <Invitations invitations={user.invitations} />}
      {sites.length === 0 ? (
        <p className="muted">You don’t belong to any site yet. Create one below.</p>
      ) : (
        <ul className="site-list">
          {sites.map((site) => (
            <li key={site.subdomain}>
              <Link to={adminPath(site.subdomain)} className="site-name">
                {site.name}
              </Link>
              <span className="muted">
                /sites/{site.subdomain} · {site.role}
              </span>
              <Link to={sitePath(site.subdomain)}>View site →</Link>
            </li>
          ))}
        </ul>
      )}
      <NewSiteForm />
    </div>
  );
}

/** Sites the user was invited to: they choose whether to join. */
function Invitations({ invitations }: { invitations: SiteSummary[] }) {
  const answer = useAnswerInvitation();
  const [error, setError] = useState<string | null>(null);

  async function handle(site: string, accept: boolean) {
    setError(null);
    try {
      await answer.mutateAsync({ site, accept });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not answer the invitation.");
    }
  }

  return (
    <section className="invitations" aria-labelledby="invitations-title">
      <h2 id="invitations-title">Invitations</h2>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <ul className="site-list">
        {invitations.map((site) => (
          <li key={site.subdomain}>
            <span className="site-name">{site.name}</span>
            <span className="muted">
              /sites/{site.subdomain} · as {roleLabels[site.role].toLowerCase()}
            </span>
            <Button
              onClick={() => void handle(site.subdomain, true)}
              disabled={answer.isPending}
              aria-label={`Accept the invitation to ${site.name}`}
            >
              Accept
            </Button>
            <Button
              variant="secondary"
              onClick={() => void handle(site.subdomain, false)}
              disabled={answer.isPending}
              aria-label={`Decline the invitation to ${site.name}`}
            >
              Decline
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function NewSiteForm() {
  const navigate = useNavigate();
  const createSite = useCreateSite();
  const fields = useSiteFields();
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const parsed = newSiteSchema.safeParse(fields.values);
    if (!parsed.success) {
      setError(describeIssue(parsed.error));
      return;
    }
    try {
      const site = await createSite.mutateAsync(parsed.data);
      navigate(adminPath(site.subdomain));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the site.");
    }
  }

  return (
    <form className="new-site" onSubmit={handleSubmit} onChange={() => setError(null)} noValidate>
      <h2>New site</h2>
      <SiteFields {...fields} />
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" disabled={createSite.isPending}>
        {createSite.isPending ? "Creating…" : "Create site"}
      </Button>
    </form>
  );
}
