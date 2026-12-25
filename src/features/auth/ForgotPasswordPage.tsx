import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { describeIssue } from "@/renderer/blockSchemas";
import { ApiError } from "@/shared/lib/apiClient";
import { Button } from "@/shared/ui/Button";
import { forgotPassword } from "./api";
import { forgotPasswordSchema } from "./authSchemas";

/** /forgot-password: asks for the email that receives a reset link. */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) return setError(describeIssue(parsed.error));
    setSubmitting(true);
    try {
      await forgotPassword(parsed.data.email);
      setSentTo(parsed.data.email);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (sentTo) {
    return (
      <div className="login">
        <h1>Check your inbox</h1>
        {/* The same message whether or not an account exists, on purpose. */}
        <p role="status">
          If an account uses {sentTo}, we’ve sent it a link to choose a new password. The link
          works for 1 hour.
        </p>
        <p className="muted">Nothing after a few minutes? Check your spam folder, or try again.</p>
        <Link to="/login">← Back to log in</Link>
      </div>
    );
  }

  return (
    <div className="login">
      <h1>Forgot your password?</h1>
      <p className="muted">Enter your email address and we’ll send you a link to choose a new one.</p>
      <form onSubmit={handleSubmit} onChange={() => setError(null)} noValidate>
        <label>
          Email
          <input
            type="email"
            autoComplete="username"
            value={email}
            maxLength={254}
            onChange={(e) => setEmail(e.target.value)}
            autoFocus
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" disabled={submitting}>
          {submitting ? "Sending…" : "Send me a link"}
        </Button>
      </form>
      <p className="muted">
        <Link to="/login">← Back to log in</Link>
      </p>
    </div>
  );
}
