import { getDb } from "./db.js";
import { HttpError } from "./http.js";

/**
 * Login rate limiting, stored in the database (serverless functions share no
 * memory). Only FAILED logins are recorded. Each rule is a sliding window:
 * "at most `max` failures in the last `windowMs`".
 */
const MINUTE = 60_000;

export const LOGIN_LIMITS = {
  /** One person guessing one account's password. */
  emailAndIp: { max: 5, windowMs: 15 * MINUTE },
  /** One machine trying many accounts ("password spraying"). */
  ip: { max: 30, windowMs: 15 * MINUTE },
  /**
   * Many machines attacking one account. Deliberately high: a low limit here
   * would let anyone lock a real user out by failing logins on purpose.
   */
  email: { max: 100, windowMs: 60 * MINUTE },
};

/** Failed attempts older than this are deleted (IP addresses are personal data). */
const RETENTION_MS = 24 * 60 * MINUTE;

/**
 * The client's IP address. On Vercel, x-real-ip / x-forwarded-for are set by
 * Vercel's proxy and can't be forged by the client. Behind another host,
 * make sure its proxy overwrites these headers too.
 */
export function getClientIp(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "unknown";
}

/** Seconds until the oldest counted failure leaves the window (at least 1). */
export function retryAfterSeconds(
  oldest: Date,
  windowMs: number,
  now: Date = new Date(),
): number {
  const ms = oldest.getTime() + windowMs - now.getTime();
  return Math.max(1, Math.ceil(ms / 1000));
}

export class TooManyAttemptsError extends HttpError {
  readonly retryAfter: number;

  /** `what` completes "Too many …", e.g. "failed login attempts". */
  constructor(retryAfter: number, what = "failed login attempts") {
    const minutes = Math.ceil(retryAfter / 60);
    super(
      429,
      `Too many ${what}. Try again in ${minutes} minute${minutes > 1 ? "s" : ""}.`,
      { "Retry-After": String(retryAfter) },
    );
    this.retryAfter = retryAfter;
  }
}

function normalize(email: string) {
  return email.trim().toLowerCase();
}

/** Throws TooManyAttemptsError if any limit is reached. Call BEFORE checking the password. */
export async function assertLoginAllowed(email: string, ip: string): Promise<void> {
  const db = getDb();
  const now = new Date();
  email = normalize(email);

  const rules = [
    { ...LOGIN_LIMITS.emailAndIp, where: { email, ip } },
    { ...LOGIN_LIMITS.ip, where: { ip } },
    { ...LOGIN_LIMITS.email, where: { email } },
  ];

  const results = await Promise.all(
    rules.map((rule) =>
      db.loginAttempt.aggregate({
        where: {
          ...rule.where,
          createdAt: { gt: new Date(now.getTime() - rule.windowMs) },
        },
        _count: { _all: true },
        _min: { createdAt: true },
      }),
    ),
  );

  let retryAfter = 0;
  results.forEach((result, i) => {
    const oldest = result._min.createdAt;
    if (result._count._all >= rules[i].max && oldest) {
      retryAfter = Math.max(retryAfter, retryAfterSeconds(oldest, rules[i].windowMs, now));
    }
  });
  if (retryAfter > 0) throw new TooManyAttemptsError(retryAfter);
}

export async function recordFailedLogin(email: string, ip: string): Promise<void> {
  const db = getDb();
  await db.loginAttempt.create({ data: { email: normalize(email), ip } });
  // Housekeeping: forget old attempts.
  await db.loginAttempt.deleteMany({
    where: { createdAt: { lt: new Date(Date.now() - RETENTION_MS) } },
  });
}

/** After a successful login, the person clearly knows the password: reset their counter. */
export async function clearFailedLogins(email: string, ip: string): Promise<void> {
  await getDb().loginAttempt.deleteMany({ where: { email: normalize(email), ip } });
}

// ── Other rate limits (registrations...) ─────────────────────────────────

export interface Limit {
  max: number;
  windowMs: number;
}

export const REGISTER_LIMIT: Limit = { max: 10, windowMs: 60 * MINUTE };
/** Invitations one person can send: inviting tells whether an email has an account. */
export const INVITE_LIMIT: Limit = { max: 20, windowMs: 60 * MINUTE };
/** Verification emails one account can ask for. */
export const VERIFICATION_EMAIL_LIMIT: Limit = { max: 5, windowMs: 60 * MINUTE };
/** "Forgot password" requests from one IP address. */
export const FORGOT_PASSWORD_IP_LIMIT: Limit = { max: 10, windowMs: 60 * MINUTE };
/** Reset emails sent to one address, so nobody can flood someone's inbox. */
export const FORGOT_PASSWORD_EMAIL_LIMIT: Limit = { max: 3, windowMs: 60 * MINUTE };
/** Emailed links one IP address can try (verify or reset). */
export const EMAIL_LINK_LIMIT: Limit = { max: 30, windowMs: 60 * MINUTE };
/** Password changes one account can attempt: each one tests the current password. */
export const PASSWORD_CHANGE_LIMIT: Limit = { max: 10, windowMs: 60 * MINUTE };

/**
 * Counts one action for `bucket`/`key` (e.g. "register" / an IP), or throws
 * TooManyAttemptsError if `limit.max` actions already happened in the window.
 * Every attempt counts, successful or not, so it also slows down people
 * probing which emails already have an account. Refused attempts aren't
 * counted, so the wait announced in Retry-After stays true.
 */
export async function consumeRateLimit(
  bucket: string,
  key: string,
  limit: Limit,
  what: string,
): Promise<void> {
  const db = getDb();
  const now = new Date();
  const result = await db.rateLimitEvent.aggregate({
    where: { bucket, key, createdAt: { gt: new Date(now.getTime() - limit.windowMs) } },
    _count: { _all: true },
    _min: { createdAt: true },
  });
  const oldest = result._min.createdAt;
  if (result._count._all >= limit.max && oldest) {
    throw new TooManyAttemptsError(retryAfterSeconds(oldest, limit.windowMs, now), what);
  }

  await db.rateLimitEvent.create({ data: { bucket, key } });
  // Housekeeping: forget old events (IP addresses are personal data).
  await db.rateLimitEvent.deleteMany({
    where: { createdAt: { lt: new Date(now.getTime() - RETENTION_MS) } },
  });
}
