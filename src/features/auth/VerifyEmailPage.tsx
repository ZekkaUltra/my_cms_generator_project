import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { ApiError } from "@/shared/lib/apiClient";
import { Button } from "@/shared/ui/Button";
import { authKeys, verifyEmail } from "./api";
import { useAuth } from "./authContext";
import { useLinkToken } from "./useLinkToken";

/**
 * /verify-email#token=…: where the "confirm your email" link leads.
 *
 * Confirming takes a click on purpose: mail scanners open links to check
 * them, and would otherwise use up the link before the person sees it.
 */
export function VerifyEmailPage() {
  const token = useLinkToken();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [state, setState] = useState<"idle" | "working" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    if (!token) return;
    setError(null);
    setState("working");
    try {
      await verifyEmail(token);
      // If this browser is logged in, its "not confirmed" banner must go.
      await queryClient.invalidateQueries({ queryKey: authKeys.me });
      setState("done");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      setState("idle");
    }
  }

  const next = user ? { to: "/admin", label: "Go to your sites" } : { to: "/login", label: "Log in" };

  if (state === "done") {
    return (
      <div className="login">
        <h1>Email address confirmed</h1>
        <p role="status">You can now publish your pages and invite people.</p>
        <Link to={next.to} className="btn btn-primary">
          {next.label}
        </Link>
      </div>
    );
  }

  return (
    <div className="login">
      <h1>Confirm your email address</h1>
      {token ? (
        <>
          <p>Click the button to confirm that this email address is yours.</p>
          <Button onClick={() => void confirm()} disabled={state === "working"}>
            {state === "working" ? "Confirming…" : "Confirm my email address"}
          </Button>
        </>
      ) : (
        <p>This link is incomplete. Open the link from the email again, or ask for a new one.</p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {(error || !token) && (
        <p className="muted">
          To get a new link, <Link to={next.to}>{user ? "open your sites" : "log in"}</Link> and
          choose “Send the email again”.
        </p>
      )}
    </div>
  );
}
