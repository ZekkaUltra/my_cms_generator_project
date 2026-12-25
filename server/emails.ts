import type { Email } from "./lib/email.js";

/** Escapes text for use inside HTML: names and site names are typed by users. */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface Content {
  to: string;
  subject: string;
  /** Paragraphs of plain text shown before the button. */
  intro: string[];
  button: { label: string; url: string };
  /** Paragraphs of plain text shown after the button. */
  outro: string[];
}

/** One layout for every email: a few paragraphs and one link. */
function build({ to, subject, intro, button, outro }: Content): Email {
  const paragraph = (text: string) => `<p style="margin:0 0 16px">${escapeHtml(text)}</p>`;
  const url = escapeHtml(button.url);
  return {
    to,
    subject,
    text: [...intro, `${button.label}: ${button.url}`, ...outro].join("\n\n"),
    html: `<div style="font-family:system-ui,sans-serif;font-size:16px;line-height:1.5;color:#1f2328;max-width:520px">
${intro.map(paragraph).join("\n")}
<p style="margin:0 0 16px"><a href="${url}" style="display:inline-block;padding:10px 18px;background:#2f6feb;color:#ffffff;text-decoration:none;border-radius:6px">${escapeHtml(button.label)}</a></p>
<p style="margin:0 0 16px;font-size:14px;color:#59636e">Or copy this link into your browser:<br>${url}</p>
${outro.map(paragraph).join("\n")}
</div>`,
  };
}

// The token goes after "#": browsers never send that part to a server, so
// the link doesn't end up in access logs.

export function verificationEmail(to: string, name: string, base: string, token: string): Email {
  return build({
    to,
    subject: "Confirm your email address",
    intro: [`Hi ${name},`, "Confirm your email address to publish your pages and invite people."],
    button: { label: "Confirm my email address", url: `${base}/verify-email#token=${token}` },
    outro: [
      "This link works for 24 hours.",
      "If you didn't create an account on CMS Generator, you can ignore this email.",
    ],
  });
}

export function passwordResetEmail(to: string, name: string, base: string, token: string): Email {
  return build({
    to,
    subject: "Reset your password",
    intro: [`Hi ${name},`, "Someone asked to reset the password of your CMS Generator account."],
    button: { label: "Choose a new password", url: `${base}/reset-password#token=${token}` },
    outro: [
      "This link works for 1 hour, once.",
      "If it wasn't you, ignore this email: your password stays the same.",
    ],
  });
}

export function invitationEmail(
  to: string,
  input: { inviterName: string; siteName: string; role: string },
  base: string,
): Email {
  return build({
    to,
    // No user-typed text in the subject: it's what shows in the inbox list.
    subject: "You're invited to a site on CMS Generator",
    intro: [
      `${input.inviterName} invited you to the site “${input.siteName}” as ${input.role}.`,
      "Log in and open “Your sites” to accept or decline.",
    ],
    button: { label: "See the invitation", url: `${base}/admin` },
    outro: ["If you don't know this person, you can decline or ignore the invitation."],
  });
}
