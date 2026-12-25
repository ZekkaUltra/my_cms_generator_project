import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { describeIssue } from "@/renderer/blockSchemas";
import { ApiError } from "@/shared/lib/apiClient";
import { adminPath } from "@/shared/lib/paths";
import { Button } from "@/shared/ui/Button";
import { homeFor } from "./afterLogin";
import { useAuth } from "./authContext";
import { PASSWORD_MIN, registerSchema } from "./authSchemas";
import { SiteFields, useSiteFields } from "./SiteFields";

/** Sign-up: creates the account and its first site, where the user is admin. */
export function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const siteFields = useSiteFields();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user && !submitting) return <Navigate to={homeFor(user)} replace />;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    // Same rules as the server, checked here for quick feedback.
    const parsed = registerSchema.safeParse({ name, email, password, ...siteFields.values });
    if (!parsed.success) {
      setError(describeIssue(parsed.error));
      return;
    }
    setSubmitting(true);
    try {
      await register(parsed.data);
      navigate(adminPath(parsed.data.subdomain), { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create your account. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="login register">
      <h1>Create your site</h1>
      <form onSubmit={handleSubmit} onChange={() => setError(null)} noValidate>
        <fieldset>
          <legend>Your account</legend>
          <label>
            Your name
            <input
              autoComplete="name"
              value={name}
              maxLength={100}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
            />
          </label>
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              value={email}
              maxLength={254}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          {/* The hint is outside the label so it isn't read as part of the field's name. */}
          <div className="field-group">
            <label>
              Password
              <input
                type="password"
                autoComplete="new-password"
                value={password}
                maxLength={200}
                onChange={(e) => setPassword(e.target.value)}
                required
                aria-describedby="password-hint"
              />
            </label>
            <span id="password-hint" className="muted hint">
              At least {PASSWORD_MIN} characters.
            </span>
          </div>
        </fieldset>
        <fieldset>
          <legend>Your site</legend>
          <SiteFields {...siteFields} />
        </fieldset>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" disabled={submitting}>
          {submitting ? "Creating…" : "Create account and site"}
        </Button>
      </form>
      <p className="muted">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </div>
  );
}
