import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";

const repo = resolve(__dirname, "../../..");
const src = join(repo, "packages/ectoflow-core/src");
const node = (...args: string[]) => spawnSync(process.execPath, args, { cwd: repo, encoding: "utf8" });

describe("core guards", () => {
  const files = readdirSync(src).map((f) => ({ f, text: readFileSync(join(src, f), "utf8") }));

  it("R15: no DOM, audio or node imports", () => {
    for (const { f, text } of files) {
      expect(text, f).not.toMatch(/\b(document|window|AudioContext|webkitAudioContext|process|require)\b/);
      expect(text, f).not.toMatch(/from\s+["'](node:|fs|path|os|crypto|child_process)/);
    }
  });

  it("R16: core under 700 lines, every file under 250", () => {
    let total = 0;
    for (const { f, text } of files) {
      const n = text.split("\n").length;
      expect(n, f).toBeLessThan(250);
      total += n;
    }
    expect(total).toBeLessThan(700);
  });
});

describe(".kiro guards", () => {
  it("R18: .gitignore does not hide .kiro", () => {
    const r = node("scripts/guard-kiro.mjs");
    expect(r.status, r.stderr).toBe(0);
    expect(readFileSync(join(repo, ".gitignore"), "utf8")).not.toMatch(/^\s*\/?\.kiro/m);
  });

  it("hook files are Kiro v1 *.json, valid shape, use npm test (not npm.cmd)", () => {
    const dir = join(repo, ".kiro/hooks");
    const files = readdirSync(dir);
    expect(files.length).toBeGreaterThanOrEqual(4);
    for (const h of files) {
      expect(h).toMatch(/\.json$/);
      const j = JSON.parse(readFileSync(join(dir, h), "utf8"));
      expect(j.version, h).toBe("v1");
      expect(Array.isArray(j.hooks) && j.hooks.length > 0, h).toBe(true);
      for (const hook of j.hooks) {
        expect(typeof hook.name, h).toBe("string");
        expect(hook.trigger, h).toBe("PostFileSave");
        expect(hook.action.type, h).toBe("command");
        expect(hook.action.command, h).not.toMatch(/npm\.cmd/);
        expect(() => new RegExp(hook.matcher), h).not.toThrow();
      }
    }
    expect(readFileSync(join(dir, "test-core-on-save.json"), "utf8")).toContain('"npm test"');
  });

  it("apps import check passes on clean code and fails on a deep import", () => {
    const d = mkdtempSync(join(tmpdir(), "ef-"));
    mkdirSync(join(d, "a"));
    writeFileSync(join(d, "a/ok.ts"), 'import { append } from "@ectoflow/core";\nimport "./x";\n');
    expect(node("scripts/check-app-imports.mjs", d).status).toBe(0);
    writeFileSync(join(d, "a/bad.ts"), 'import { canonical } from "@ectoflow/core/src/log";\n');
    expect(node("scripts/check-app-imports.mjs", d).status).toBe(1);
    writeFileSync(join(d, "a/bad.ts"), 'import { x } from "../../packages/ectoflow-core/src/index";\n');
    expect(node("scripts/check-app-imports.mjs", d).status).toBe(1);
  }, 30000); // starts node three times; the default 5 s can fail on a busy machine
});
