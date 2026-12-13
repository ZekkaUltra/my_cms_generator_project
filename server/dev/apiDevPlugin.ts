import type { IncomingMessage, ServerResponse } from "node:http";
import { resolve } from "node:path";
import { Readable } from "node:stream";
import { loadEnv, type Plugin } from "vite";
import { resolveApiFile } from "./resolveApiFile.js";

/**
 * Development only: serves the files in `api/` from the Vite dev server, the
 * way Vercel serves them in production. So `npm run dev` runs frontend + API.
 */
export function apiDevPlugin(): Plugin {
  const apiDir = resolve("api");

  return {
    name: "api-dev",
    apply: "serve",

    config(_, { mode }) {
      // Make .env values (DATABASE_URL...) visible to the API code via
      // process.env, without overriding variables that are already set.
      for (const [key, value] of Object.entries(loadEnv(mode, process.cwd(), ""))) {
        process.env[key] ??= value;
      }
    },

    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
        if (!url.pathname.startsWith("/api/")) return next();

        try {
          const segments = url.pathname.split("/").filter(Boolean).slice(1);
          const file = resolveApiFile(apiDir, segments);
          if (!file) return sendJson(res, 404, { error: "Not found" });

          const mod = await server.ssrLoadModule(file);
          const method = req.method ?? "GET";
          const fn = mod[method];
          if (typeof fn !== "function") {
            return sendJson(res, 405, { error: `${method} not allowed` });
          }

          const response: Response = await fn(toRequest(req, url));
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (error) {
          server.ssrFixStacktrace(error as Error);
          console.error(error);
          sendJson(res, 500, { error: "Internal server error" });
        }
      });
    },
  };
}

function toRequest(req: IncomingMessage, url: URL): Request {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") headers.set(key, value);
    else if (Array.isArray(value)) value.forEach((v) => headers.append(key, v));
  }
  // Like Vercel's proxy: the client IP comes from the connection, never from
  // headers the client sent (they could be forged).
  headers.delete("x-real-ip");
  headers.set("x-forwarded-for", req.socket.remoteAddress ?? "unknown");

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  return new Request(url, {
    method: req.method,
    headers,
    body: hasBody ? (Readable.toWeb(req) as ReadableStream) : undefined,
    // Required by Node when streaming a request body.
    ...(hasBody ? { duplex: "half" } : {}),
  } as RequestInit);
}

function sendJson(res: ServerResponse, status: number, data: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(data));
}
