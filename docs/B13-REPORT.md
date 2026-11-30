# B13 report: GitHub Pages deploy (no Vercel login)

## What was added
- `scripts/build-site.mjs`: builds both apps (`npm run build -w <app>`, which runs tsc then vite, base "./"), then assembles `site-dist/` = `site/index.html` + `fleet/` + `synth/`. Root script `build:site`. `site-dist/` is in `.gitignore`.
- `.github/workflows/pages.yml`: on push to main and workflow_dispatch. Permissions contents read, pages write, id-token write. Concurrency group `pages`. Job build: checkout@v7, setup-node@v7 (Node 20, npm cache), `npm ci`, `npm test`, `npm run build:site`, configure-pages@v6, upload-pages-artifact@v5 (path site-dist). Job deploy: deploy-pages@v5, environment github-pages. Major tags were taken from each action repo's latest release via the GitHub API on 2026-11-30, and each tag ref was confirmed to exist.
- `site/index.html`: landing page (Halloween look, two cards to `./fleet/?demo=blackout` and `./synth/?demo=synth`, one kernel-proof line, repo link).
- README live rows now hold the real URLs. `apps/*/vercel.json` deleted (`git rm`, staged, not committed).

## Local checks (results)
| Check | Result |
|---|---|
| `npm run build:site` | ok, `site-dist/{index.html,fleet,synth}` |
| Served under `/ECTOFLOW/` (headless Chrome, raw CDP), landing, fleet `?demo=blackout`, synth `?demo=synth`, at 390 and 1280 | 6 of 6 ok: 0 console errors, 0 asset 404s, footer present, no sideways scroll, canvas present |
| Screenshots looked at | `docs/shots/site-{landing,fleet,synth}-{390,1280}.png`: landing, fleet 390 and synth 1280 viewed, all render correctly (map and ghosts drawn, chain intact, footer text visible) |
| `node scripts/check-app-imports.mjs` | ok ("apps import only the core index") |
| `node scripts/guard-kiro.mjs` | ok on the first run; reads ".kiro is not ignored (21 files)" |
| `npm run typecheck` | ok |
| `npm test` | 82 of 83 pass, 1 FAIL not caused by this change (see below) |

### The failing test
`guards.test.ts` "hook files are *.kiro.hook...": at 15:53 someone or something else (not this work) created untracked `.kiro/hooks/{apps-import-core-index,demo-length-on-save,guard-gitignore,test-core-on-save}.json` next to the `.kiro.hook` files. The test wants only `*.kiro.hook`. I did not delete them (not my files). Remove those four `.json` files and the test should pass again. Before they appeared, the first run had a second, timing-only failure (`speed (G)` 595 ms vs 500 ms) while the machine was busy.
Also the CI step `npm test` in pages.yml will fail the deploy if those files get committed. Do not commit them.

## file:// and sub-path
- Sub-path `/ECTOFLOW/fleet/` and `/ECTOFLOW/synth/`: works (above).
- Opening `dist/index.html` straight from disk (file://): FAILS in Chrome for both apps. Vite emits `<script type="module" crossorigin>` and a crossorigin stylesheet, and Chrome blocks those from origin "null" (CORS). The page shows the HTML but no app. `vite.config.ts` comments say it opens offline from disk, which is not true for Chrome. Not fixed (out of scope, files not mine). Use any static server, or the live URL.

## The one-time owner step
GitHub repo `parthlaturiya1/ECTOFLOW` > Settings > Pages > Build and deployment > Source = **GitHub Actions**. Then push to main (or run the "pages" workflow by hand from the Actions tab).
- `enablement: true` on configure-pages: per that action's documented behavior it needs a token with repo admin / pages write beyond the default `GITHUB_TOKEN` (a PAT or app token). The default token cannot enable Pages. I did not set it and did not test it. So the owner click is needed.

## Expected URLs
- Landing: https://parthlaturiya1.github.io/ECTOFLOW/
- Fleet: https://parthlaturiya1.github.io/ECTOFLOW/fleet/?demo=blackout
- Synth: https://parthlaturiya1.github.io/ECTOFLOW/synth/?demo=synth

## Not verified
- The workflow has never run on GitHub (no push). YAML was not linted by a tool; action inputs were written from memory of their docs.
- Pages source setting, environment protection rules for `github-pages`, and the deployed URLs are unchecked.
- Audio on the synth (needs a click) was not tested on the live site. Only Chrome on Windows was tested.
- Nothing committed. Verification script lived in the temp folder, not the repo.
