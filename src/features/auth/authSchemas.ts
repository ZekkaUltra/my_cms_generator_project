// Validation rules for accounts and sites, shared by the browser (quick
// feedback) and the API (the real check). The server imports this file, so
// keep relative imports ending in ".js" and don't use the "@/" alias.
import { z } from "zod";
import { slugify } from "../../renderer/blockSchemas.js";

/**
 * Site addresses that would clash with the platform's own URLs, or that
 * could later be used to impersonate it once sites get real subdomains.
 */
const RESERVED_SUBDOMAINS = new Set([
  "admin", "api", "app", "assets", "auth", "blog", "dashboard", "demo", "dev",
  "docs", "help", "login", "logout", "mail", "new", "register", "root",
  "signup", "sites", "static", "status", "support", "test", "www",
]);

export const SUBDOMAIN_MIN = 3;
export const SUBDOMAIN_MAX = 30;
export const PASSWORD_MIN = 10;

export const subdomainSchema = z
  .string()
  .trim()
  .min(SUBDOMAIN_MIN, `Site address must be at least ${SUBDOMAIN_MIN} characters`)
  .max(SUBDOMAIN_MAX, `Site address must be at most ${SUBDOMAIN_MAX} characters`)
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Site address: use lowercase letters, numbers and dashes, e.g. my-bakery",
  )
  .refine((value) => !RESERVED_SUBDOMAINS.has(value), "This site address is reserved");

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email("Enter a valid email address"));

export const newSiteSchema = z.object({
  siteName: z.string().trim().min(1, "Site name is required").max(100),
  subdomain: subdomainSchema,
});
export type NewSiteInput = z.input<typeof newSiteSchema>;

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, `Password must be at least ${PASSWORD_MIN} characters`)
  .max(200, "Password must be at most 200 characters");

export const registerSchema = newSiteSchema.extend({
  name: z.string().trim().min(1, "Your name is required").max(100),
  email: emailSchema,
  password: passwordSchema,
});
export type RegisterInput = z.input<typeof registerSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password").max(200),
  newPassword: passwordSchema,
});

/** A token from an emailed link. */
const tokenSchema = z.string().min(20).max(200);

export const verifyEmailSchema = z.object({ token: tokenSchema });
export const forgotPasswordSchema = z.object({ email: emailSchema });
export const resetPasswordSchema = z.object({ token: tokenSchema, newPassword: passwordSchema });

export const roleSchema = z.enum(["admin", "editor", "viewer"]);

/** Body of "invite someone to a site". */
export const inviteSchema = z.object({ email: emailSchema, role: roleSchema });

/** Body of "change a member's role". */
export const memberRoleSchema = z.object({ role: roleSchema });

/** Body of "rename a site". */
export const renameSiteSchema = newSiteSchema.pick({ siteName: true });

/** "Marie's Bakery!" → "maries-bakery", cut to the maximum length. */
export function subdomainFromName(name: string): string {
  return slugify(name.replace(/['’]/g, "")).slice(0, SUBDOMAIN_MAX).replace(/-+$/, "");
}
