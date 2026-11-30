// Builds both apps and assembles site-dist/: landing page + fleet/ + synth/. Cross-platform.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(import.meta.url), "..", "..");
const out = resolve(root, "site-dist");
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const apps = [["fleet", "apps/spectral-fleet"], ["synth", "apps/phantasm-synth"]];

for (const [, dir] of apps) {
  const r = spawnSync(npm, ["run", "build", "-w", dir], { cwd: root, stdio: "inherit", shell: process.platform === "win32" });
  if (r.status !== 0) { console.error(`build failed: ${dir}`); process.exit(1); }
}
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(resolve(root, "site"), out, { recursive: true });
for (const [name, dir] of apps) {
  const dist = resolve(root, dir, "dist");
  if (!existsSync(resolve(dist, "index.html"))) { console.error(`missing ${dir}/dist/index.html`); process.exit(1); }
  cpSync(dist, resolve(out, name), { recursive: true });
}
console.log("site-dist ready:", out);
