/** Throw this from a handler to send an error response with a given status. */
export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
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
        return json({ error: error.message }, { status: error.status });
      }
      console.error(error);
      return json({ error: "Internal server error" }, { status: 500 });
    }
  };
}

/** Last segment of the URL path, e.g. "home" for /api/pages/home. */
export function lastPathSegment(request: Request): string {
  const segments = new URL(request.url).pathname.split("/").filter(Boolean);
  return decodeURIComponent(segments.at(-1) ?? "");
}
