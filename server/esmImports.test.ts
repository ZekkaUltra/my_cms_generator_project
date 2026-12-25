// @vitest-environment node
/**
 * Vercel runs the API as native ES modules, where a relative import must name
 * the file exactly ("./db.js", not "./db"). The build doesn't catch a missing
 * extension: the API would only crash once deployed. This test follows every
 * import reachable from api/ and fails on any that would break.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "..");

function listTs(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return listTs(path);
    return name.endsWith(".ts") && !name.endsWith(".test.ts") ? [path] : [];
  });
}

// Runtime imports/re-exports with a relative path. `import type` / `export type`
// are erased when compiled, so they don't matter.
const RUNTIME_IMPORT =
  /^\s*(?:import|export)\s+(?!type\b)(?:[^"';]*?\s+from\s+)?["'](\.{1,2}\/[^"']+)["']/gm;

function checkFrom(entries: string[]) {
  const problems: string[] = [];
  const seen = new Set<string>();
  const queue = [...entries];

  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    if (file.includes(`${join("server", "generated")}`)) continue; // Prisma output

    for (const match of readFileSync(file, "utf8").matchAll(RUNTIME_IMPORT)) {
      const specifier = match[1];
      const where = `${relative(root, file)} imports "${specifier}"`;
      if (specifier.startsWith("@/")) {
        problems.push(`${where}: the @/ alias doesn't work in server code`);
      } else if (!specifier.endsWith(".js")) {
        problems.push(`${where}: add the .js extension`);
      } else {
        const target = resolve(dirname(file), specifier.replace(/\.js$/, ".ts"));
        if (existsSync(target)) queue.push(target);
        else if (!existsSync(resolve(dirname(file), specifier))) {
          problems.push(`${where}: file not found`);
        }
      }
    }
  }
  return problems;
}

describe("server imports", () => {
  it("use explicit .js paths everywhere the API reaches", () => {
    expect(checkFrom(listTs(join(root, "api")))).toEqual([]);
  });

  it("would catch an import without extension", () => {
    const src = `import { a } from "./a";\nimport type { B } from "./b";\nexport * from "./c.js";`;
    const found = [...src.matchAll(RUNTIME_IMPORT)].map((m) => m[1]);
    expect(found).toEqual(["./a", "./c.js"]);
  });
});
