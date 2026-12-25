import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { describeIssue } from "@/renderer/blockSchemas";
import { ApiError } from "@/shared/lib/apiClient";
import { Button } from "@/shared/ui/Button";
import { authKeys, resetPassword } from "./api";
import { PASSWORD_MIN, resetPasswordSchema } from "./authSchemas";
import { useLinkToken } from "./useLinkToken";

/** /reset-password#token=…: where the "reset your password" link leads. */
export function ResetPasswordPage() {
  const token = useLinkToken();
  const queryClient = useQueryClient();
  const [newPassword, setNewPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!token) return;
    setError(null);
    const parsed = resetPasswordSchema.safeParse({ token, newPassword });
    if (!parsed.success) return setError(describeIssue(parsed.error));
    if (newPassword !== repeat) return setError("The two passwords don’t match");

    setSubmitting(true);
    try {
      await resetPassword(parsed.data);
      // The server logged this account out everywhere, this browser included.
      queryClient.setQueryData(authKeys.me, null);
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== "auth" });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="login">
        <h1>Password changed</h1>
        <p role="status">You were logged out on every device. Log in with your new password.</p>
        <Link to="/login" className="btn btn-primary">
          Log in
        </Link>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="login">
        <h1>Choose a new password</h1>
        <p>This link is incomplete. Open the link from the email again, or ask for a new one.</p>
        <Link to="/forgot-password">Ask for a new link</Link>
      </div>
    );
  }

  return (
    <div className="login register">
      <h1>Choose a new password</h1>
      <form onSubmit={handleSubmit} onChange={() => setError(null)} noValidate>
        {/* The hint is outside the label so it isn't read as part of the field's name. */}
        <div className="field-group">
          <label>
            New password
            <input
              type="password"
              autoComplete="new-password"
              value={newPassword}
              maxLength={200}
              aria-describedby="reset-password-hint"
              onChange={(e) => setNewPassword(e.target.value)}
              autoFocus
            />
          </label>
          <span id="reset-password-hint" className="muted hint">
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
        {error && (
          <p className="form-error" role="alert">
            {error}{" "}
            {/invalid or has expired/.test(error) && (
              <Link to="/forgot-password">Ask for a new link</Link>
            )}
          </p>
        )}
        <Button type="submit" disabled={submitting}>
          {submitting ? "Saving…" : "Change password"}
        </Button>
      </form>
    </div>
  );
}
