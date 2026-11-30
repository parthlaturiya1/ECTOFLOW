// Apps may import the core only as "@ectoflow/core" (its index). Exit 1 and list offenders otherwise.
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(process.argv[2] ?? "apps");
const bad = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "dist") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(ts|tsx|js|mjs|jsx)$/.test(name)) check(p);
  }
};
const check = (file) => {
  const text = readFileSync(file, "utf8");
  for (const m of text.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)) {
    const spec = m[1];
    const deep = spec.startsWith("@ectoflow/core/");
    const reach = /(^|\/)packages\/|ectoflow-core/.test(spec);
    if (deep || reach) bad.push(`${file}: ${spec}`);
  }
};
if (existsSync(root)) walk(root);
if (bad.length) {
  console.error("Apps must import only '@ectoflow/core':\n" + bad.join("\n"));
  process.exit(1);
}
console.log("apps import only the core index");
