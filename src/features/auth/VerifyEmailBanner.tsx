import { useState } from "react";
import { ApiError } from "@/shared/lib/apiClient";
import { sendVerificationEmail } from "./api";
import { useAuth } from "./authContext";

/**
 * Shown to logged-in users who haven't confirmed their email address yet:
 * says what they can't do until then, and lets them ask for the email again.
 */
export function VerifyEmailBanner() {
  const { user } = useAuth();
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  if (!user || user.emailVerified) return null;

  async function resend() {
    setError(null);
    setState("sending");
    try {
      await sendVerificationEmail();
      setState("sent");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not send the email. Please try again.");
      setState("idle");
    }
  }

  return (
    <div className="verify-banner" role="region" aria-label="Email confirmation">
      <p>
        <strong>Confirm your email address.</strong> We sent a link to {user.email}. Until you
        open it, you can edit but not publish or invite people.
      </p>
      {state === "sent" ? (
        <p role="status">Email sent. It can take a minute to arrive; check your spam folder too.</p>
      ) : (
        <button
          type="button"
          className="link-button"
          onClick={() => void resend()}
          disabled={state === "sending"}
        >
          {state === "sending" ? "Sending…" : "Send the email again"}
        </button>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
