/** Throw this from a handler to send an error response with a given status. */
export class HttpError extends Error {
  readonly status: number;
  /** Extra response headers, e.g. Retry-After. */
  readonly headers: Record<string, string>;

  constructor(status: number, message: string, headers: Record<string, string> = {}) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.headers = headers;
  }
}

export function json(data: unknown, init: ResponseInit = {}): Response {
  return Response.json(data, init);
}

type Handler = (request: Request) => Promise<Response>;

/**
 * Wraps an API handler: turns HttpError into a JSON error response and hides
 * unexpected errors from the client (they are logged on the server instead).
 */
export function handler(fn: Handler): Handler {
  return async (request) => {
    try {
      return await fn(request);
    } catch (error) {
      if (error instanceof HttpError) {
        return json(
          { error: error.message },
          { status: error.status, headers: error.headers },
        );
      }
      console.error(error);
      return json({ error: "Internal server error" }, { status: 500 });
    }
  };
}

/**
 * A segment of the URL path, counted from the end: 0 = last.
 * e.g. for /api/admin/pages/home/publish, pathSegment(request, 1) is "home".
 */
export function pathSegment(request: Request, fromEnd = 0): string {
  const segments = new URL(request.url).pathname.split("/").filter(Boolean);
  return decodeURIComponent(segments.at(-1 - fromEnd) ?? "");
}

/** Last segment of the URL path, e.g. "home" for /api/pages/home. */
export function lastPathSegment(request: Request): string {
  return pathSegment(request, 0);
}

/** True when the browser reached us over HTTPS (Vercel sets x-forwarded-proto). */
export function isSecureRequest(request: Request): boolean {
  const proto = request.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  return new URL(request.url).protocol === "https:";
}

function requestHost(request: Request): string {
  return (
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    new URL(request.url).host
  );
}

/**
 * CSRF protection for requests that change data: browsers send an Origin
 * header with POST/PUT/PATCH/DELETE, and it must be our own site.
 * (SameSite=Lax cookies already block most cross-site requests; this is a
 * second layer.)
 */
export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  if (!origin) return; // non-browser clients (curl, scripts) don't send it
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new HttpError(403, "Invalid origin");
  }
  if (originHost !== requestHost(request)) {
    throw new HttpError(403, "Cross-site request refused");
  }
}

/** Parses the JSON body and checks it with a Zod schema (400 if invalid). */
type Issue = { path: PropertyKey[]; message: string };

export async function readJson<T>(
  request: Request,
  schema: {
    safeParse(
      data: unknown,
    ): { success: true; data: T } | { success: false; error: { issues: Issue[] } };
  },
): Promise<T> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new HttpError(400, "Request body must be JSON");
  }
  const result = schema.safeParse(body);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue?.path.length ? `${issue.path.map(String).join(".")}: ` : "";
    throw new HttpError(400, issue ? `${where}${issue.message}` : "Invalid request body");
  }
  return result.data;
}
