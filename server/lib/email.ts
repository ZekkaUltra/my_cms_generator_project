/**
 * Sending email. Three modes, chosen by the environment:
 *
 * - "resend":  RESEND_API_KEY is set. Emails go through Resend's API.
 * - "console": no key, and not running on Vercel (local development). Emails
 *              are printed in the server's terminal, so links can be clicked.
 * - "none":    no key on Vercel. Nothing can be sent, so everything that
 *              depends on email is switched off (see verificationRequired).
 */
export type EmailMode = "resend" | "console" | "none";

export interface Email {
  to: string;
  subject: string;
  /** Plain-text version: what the console mode prints, and a fallback for mail apps. */
  text: string;
  html: string;
}

/** Resend's shared test sender: it only delivers to the Resend account's own address. */
const DEFAULT_FROM = "CMS Generator <onboarding@resend.dev>";

export function emailMode(env: NodeJS.ProcessEnv = process.env): EmailMode {
  if (env.RESEND_API_KEY) return "resend";
  return env.VERCEL ? "none" : "console";
}

/**
 * True when new accounts must verify their email before publishing or
 * inviting. Only possible when we can actually send the verification email.
 */
export function verificationRequired(env: NodeJS.ProcessEnv = process.env): boolean {
  return emailMode(env) !== "none";
}

/** Thrown when an email could not be sent. The message is safe to log, not to show. */
export class EmailError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmailError";
  }
}

/** Sends one email, or throws EmailError. */
export async function sendEmail(email: Email, env: NodeJS.ProcessEnv = process.env): Promise<void> {
  const mode = emailMode(env);
  if (mode === "none") throw new EmailError("Email is not configured (RESEND_API_KEY is missing)");

  if (mode === "console") {
    console.log(
      `\n──── Email (not sent: no RESEND_API_KEY) ────\nTo: ${email.to}\nSubject: ${email.subject}\n\n${email.text}\n─────────────────────────────────────────────\n`,
    );
    return;
  }

  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM || DEFAULT_FROM,
        to: [email.to],
        subject: email.subject,
        text: email.text,
        html: email.html,
      }),
      // Don't keep the visitor waiting if Resend is slow.
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    throw new EmailError(`Could not reach Resend: ${(error as Error).message}`);
  }

  if (!response.ok) {
    // e.g. 403 when sending from onboarding@resend.dev to someone else, or
    // from a domain that isn't verified in Resend.
    const body = await response.text().catch(() => "");
    throw new EmailError(`Resend answered ${response.status}: ${body.slice(0, 300)}`);
  }
}
