import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { describeIssue } from "@/renderer/blockSchemas";
import { ApiError } from "@/shared/lib/apiClient";
import { Button } from "@/shared/ui/Button";
import { changePassword } from "./api";
import { useAuth } from "./authContext";
import { VerifyEmailBanner } from "./VerifyEmailBanner";
import { PASSWORD_MIN, changePasswordSchema } from "./authSchemas";

/** /account: the logged-in user's own account. */
export function AccountPage() {
  const { user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const parsed = changePasswordSchema.safeParse({ currentPassword, newPassword });
    if (!parsed.success) return setError(describeIssue(parsed.error));
    if (newPassword !== repeat) return setError("The two new passwords don’t match");

    setSubmitting(true);
    try {
      await changePassword(parsed.data);
      setCurrentPassword("");
      setNewPassword("");
      setRepeat("");
      setNotice("Password changed. You were logged out on your other devices.");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not change your password. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login register">
      <p>
        <Link to="/admin">← Your sites</Link>
      </p>
      <h1>Your account</h1>
      <p className="muted">
        {user?.name} · {user?.email}
      </p>
      <VerifyEmailBanner />
      <form
        onSubmit={handleSubmit}
        onChange={() => {
          setError(null);
          setNotice(null);
        }}
        noValidate
      >
        <fieldset>
          <legend>Change password</legend>
          {/* Lets password managers know which account this is for. */}
          <input type="email" autoComplete="username" value={user?.email ?? ""} readOnly hidden />
          <label>
            Current password
            <input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              maxLength={200}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </label>
          {/* The hint is outside the label so it isn't read as part of the field's name. */}
          <div className="field-group">
            <label>
              New password
              <input
                type="password"
                autoComplete="new-password"
                value={newPassword}
                maxLength={200}
                aria-describedby="new-password-hint"
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </label>
            <span id="new-password-hint" className="muted hint">
              At least {PASSWORD_MIN} characters.
            </span>
          </div>
          <label>
            Repeat the new password
            <input
              type="password"
              autoComplete="new-password"
              value={repeat}
              maxLength={200}
              onChange={(e) => setRepeat(e.target.value)}
            />
          </label>
        </fieldset>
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
        <Button type="submit" disabled={submitting}>
          {submitting ? "Saving…" : "Change password"}
        </Button>
      </form>
    </div>
  );
}
