// Exit 1 if git would ignore anything inside .kiro. Run from the repo root.
import { spawnSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const files = [];
const walk = (d) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else files.push(p.split("\\").join("/"));
  }
};
walk(".kiro");
const r = spawnSync("git", ["check-ignore", ...files], { encoding: "utf8" });
if (r.status === 0 && r.stdout.trim()) {
  console.error(".gitignore hides these .kiro files:\n" + r.stdout);
  process.exit(1);
}
console.log(".kiro is not ignored (" + files.length + " files)");
