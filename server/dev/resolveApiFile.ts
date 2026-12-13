import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const DYNAMIC = /^\[[^\].]+\](\.ts)?$/;

function isDir(path: string) {
  return existsSync(path) && statSync(path).isDirectory();
}

function findDynamic(dir: string, wantDir: boolean): string | undefined {
  return readdirSync(dir).find(
    (name) =>
      DYNAMIC.test(name) &&
      (wantDir ? isDir(join(dir, name)) : name.endsWith(".ts")),
  );
}

/**
 * Maps a URL path under /api to a handler file, following Vercel's rules:
 *   /api/admin/pages      → api/admin/pages/index.ts
 *   /api/admin/pages/home → api/admin/pages/home.ts, or api/admin/pages/[slug].ts
 * Exact names win over dynamic [param] names. Returns null if nothing matches.
 */
export function resolveApiFile(apiDir: string, segments: string[]): string | null {
  let dir = apiDir;

  for (const [i, segment] of segments.entries()) {
    const isLast = i === segments.length - 1;

    if (isLast) {
      const file = join(dir, `${segment}.ts`);
      if (existsSync(file)) return file;
      const index = join(dir, segment, "index.ts");
      if (existsSync(index)) return index;
      const dynamicFile = findDynamic(dir, false);
      if (dynamicFile) return join(dir, dynamicFile);
      const dynamicDir = findDynamic(dir, true);
      if (dynamicDir && existsSync(join(dir, dynamicDir, "index.ts"))) {
        return join(dir, dynamicDir, "index.ts");
      }
      return null;
    }

    if (isDir(join(dir, segment))) {
      dir = join(dir, segment);
      continue;
    }
    const dynamicDir = findDynamic(dir, true);
    if (!dynamicDir) return null;
    dir = join(dir, dynamicDir);
  }

  const index = join(dir, "index.ts");
  return existsSync(index) ? index : null;
}
