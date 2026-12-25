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
 * Reads named parameters from the URL path using a pattern, e.g.
 * routeParams(request, "/api/sites/:site/pages/:slug") on
 * /api/sites/demo/pages/about gives { site: "demo", slug: "about" }.
 * A path that doesn't match the pattern is a 404.
 */
export function routeParams<P extends string>(
  request: Request,
  pattern: P,
): Record<ParamNames<P>, string> {
  const params = matchPath(new URL(request.url).pathname, pattern);
  if (!params) throw new HttpError(404, "Not found");
  return params as Record<ParamNames<P>, string>;
}

/** Names of the ":param" parts of a pattern, as a type. */
type ParamNames<P extends string> = P extends `${string}:${infer Name}/${infer Rest}`
  ? Name | ParamNames<`/${Rest}`>
  : P extends `${string}:${infer Name}`
    ? Name
    : never;

/** The parameters of `pathname` for `pattern`, or null if it doesn't match. */
export function matchPath(
  pathname: string,
  pattern: string,
): Record<string, string> | null {
  const parts = pathname.split("/").filter(Boolean);
  const patternParts = pattern.split("/").filter(Boolean);
  if (parts.length !== patternParts.length) return null;

  const params: Record<string, string> = {};
  for (let i = 0; i < parts.length; i++) {
    let value: string;
    try {
      value = decodeURIComponent(parts[i]);
    } catch {
      return null; // malformed %-encoding
    }
    const expected = patternParts[i];
    if (expected.startsWith(":")) params[expected.slice(1)] = value;
    else if (expected !== value) return null;
  }
  return params;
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

/** A query-string parameter (`?name=value`), or null if absent or empty. */
export function queryParam(request: Request, name: string): string | null {
  return new URL(request.url).searchParams.get(name) || null;
}

/** A query-string parameter that must be present (400 otherwise). */
export function requiredQueryParam(request: Request, name: string): string {
  const value = queryParam(request, name);
  if (!value) throw new HttpError(400, `Missing "${name}" in the URL`);
  return value;
}

/** An empty "204 No Content" answer, e.g. after a delete. */
export function noContent(): Response {
  return new Response(null, { status: 204 });
}
