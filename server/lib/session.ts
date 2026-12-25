import { createHash, randomBytes } from "node:crypto";
import { parseCookies, serializeCookie } from "./cookies.js";
import { getDb } from "./db.js";
import { isSecureRequest } from "./http.js";

const SESSION_DAYS = 30;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;

/**
 * Over HTTPS the cookie uses the "__Host-" prefix: browsers then require
 * Secure + Path=/ and refuse it if set for another domain, which blocks
 * cookie-injection tricks. Plain http://localhost can't use the prefix.
 */
function cookieName(request: Request): string {
  return isSecureRequest(request) ? "__Host-cms_session" : "cms_session";
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function readToken(request: Request): string | undefined {
  return parseCookies(request.headers.get("cookie"))[cookieName(request)];
}

/** Creates a session for the user and returns the Set-Cookie header value. */
export async function createSession(
  userId: string,
  request: Request,
): Promise<string> {
  const db = getDb();
  const token = randomBytes(32).toString("base64url");
  const now = new Date();

  // Housekeeping: drop this user's expired sessions.
  await db.session.deleteMany({ where: { userId, expiresAt: { lt: now } } });

  await db.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt: new Date(now.getTime() + SESSION_MS),
      userAgent: request.headers.get("user-agent")?.slice(0, 500),
    },
  });

  return serializeCookie(cookieName(request), token, {
    maxAgeSeconds: SESSION_MS / 1000,
    secure: isSecureRequest(request),
  });
}

/** The logged-in user for this request, or null. */
export async function getSessionUser(request: Request) {
  const token = readToken(request);
  if (!token) return null;

  const db = getDb();
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!session) return null;

  if (session.expiresAt <= new Date()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  return session.user;
}

/** Deletes the current session (if any) and returns a Set-Cookie that clears it. */
export async function destroySession(request: Request): Promise<string> {
  const token = readToken(request);
  if (token) {
    await getDb().session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  return serializeCookie(cookieName(request), "", {
    maxAgeSeconds: 0,
    secure: isSecureRequest(request),
  });
}

/**
 * Logs the user out everywhere except in the browser making this request.
 * Call after a password change: a stolen session must stop working.
 */
export async function destroyOtherSessions(userId: string, request: Request): Promise<void> {
  const token = readToken(request);
  await getDb().session.deleteMany({
    where: { userId, ...(token ? { tokenHash: { not: hashToken(token) } } : {}) },
  });
}
