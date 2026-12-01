# Test report — pilot integration checkpoint

This report records local execution only. Old 2026-10-29 report results were not reused as current evidence.

## Phase IV UI/UX verification — 2026-11-30

This section is the current evidence for `feat/pilot-ui-refinement`, based on remote `release/pilot-1.0` HEAD/tree `34aa58f30539fffbad4a1ba605927ed720bd07ce`. All browser/API fixtures and screenshots are synthetic and local; this is not Cloudflare staging or production acceptance.

| Check | Result |
|---|---|
| Astro frontend / Worker backend type check | PASS; Astro 32 files, 0 errors/warnings/hints |
| Test TypeScript check | PASS |
| Root test suite | 69 passed, 1 platform-specific POSIX backup permission/symlink test skipped on Windows |
| Cloudflare Pages build and artifact checks | PASS; 12 static routes, base-path assets, redirects, CSP metadata, active navigation |
| Local production-artifact HTTP/browser suite | PASS; 10 routes, local SQLite feedback write, theme persistence/system sync, feedback validation/retention, keyboard/no-JS, Turnstile lifecycle |
| Codex review regressions | PASS; sticky-header anchor positioning at 360px, 768px and 1440px; Turnstile submit gating after theme changes; stale challenge callbacks ignored |
| Demo browser workflow | PASS with synthetic identities, local SQLite and mocked widget/Siteverify; login, session reload, CRUD, logout, theme refresh, 4 viewport widths |
| Club/Event/Food/Hangouts/PassItOn browser workflows | PASS; existing filters/search/empty states/keyboard interactions and responsive checks |
| Light visual capture | 99 route/width screenshots; 0 page errors, overflows or route failures |
| Dark visual capture | 99 route/width screenshots; 0 page errors, overflows or route failures |
| Selected axe checks | 44 route/mode audits at 375px and 1440px; 0 WCAG 2 A/AA or 2.1 A/AA violations |

## Public Roadmap retirement verification — 2026-12-02

This change is based on latest `release/pilot-1.0` commit `6602b61b1c5c464dc4134fade39c1f3b74a967fe`. Public development status content and the Roadmap page were removed; internal status, release notes, issues, and historical visual baselines remain. No Sitemap generator or Sitemap file is configured in this repository.

| Check | Result |
|---|---|
| Frontend / Worker and test TypeScript checks | PASS; Astro 31 files, 0 diagnostics |
| Root test suite | 69 passed, 1 POSIX-only test skipped on Windows |
| Standard Astro build / `test:build` | PASS; 10 public routes and 404; Roadmap output and links absent |
| Cloudflare Pages build / artifact checks | PASS; 10 public routes and 404; navigation, assets, and four legacy redirect patterns verified |
| Wrangler Pages local redirect check | PASS; `/roadmap`, `/roadmap/`, `/aeust-life/roadmap`, and `/aeust-life/roadmap/` each return 301 to `/aeust-life/` |
| Browser route/theme/responsive checks | PASS; 27 route/viewport checks at 360px, 768px and 1440px; retired route returns 404 locally; no horizontal overflow |
| Isolated production-artifact HTTP/browser suite | PASS; 9 service routes, feedback form, theme, Turnstile and no-JS checks |
| Self-hosted build and route checks | PASS; 10 application routes plus 404 |
| Self-hosted responsive browser checks | PASS; 20 route/viewport checks at 360px and 1440px |

These are local builds, browser tests, and Wrangler Pages emulation only; no Cloudflare staging/production resources were changed and no deployment was performed. Archived UI regression reports and screenshots still describe the earlier public Roadmap version and are retained as historical evidence.

Review screenshots (home and feedback, mobile 375px / desktop 1440px):

| View | Light | Dark |
|---|---|---|
| Home mobile | [PNG](phase4-ui/home-light-mobile.png) | [PNG](phase4-ui/home-dark-mobile.png) |
| Home desktop | [PNG](phase4-ui/home-light-desktop.png) | [PNG](phase4-ui/home-dark-desktop.png) |
| Feedback mobile | [PNG](phase4-ui/feedback-light-mobile.png) | [PNG](phase4-ui/feedback-dark-mobile.png) |
| Feedback desktop | [PNG](phase4-ui/feedback-light-desktop.png) | [PNG](phase4-ui/feedback-dark-desktop.png) |

The public GitHub branches and local Git history did not contain two complete, separately identifiable GitHub Agent and Codex UI releases. The older `main` snapshot was compared with the selected release and does not include several current guide/demo pages; no older content was merged over the required release baseline. No live Cloudflare Turnstile, staging binding, remote D1 operation, or deployment is claimed.

| Check | Observed result |
|---|---|
| frontend/backend type check | PASS, frontend0 errors/warnings/hints |
| test TypeScript check | PASS |
| root unit/API/migration/backup tests | 48/48 PASS |
| Bot check/build/unit tests | PASS;83/83 PASS |
| Astro and Pages build | 12 static pages built; route/assets/404/CSP/link checks PASS |
| isolated production-artifact HTTP/browser | PASS; real local SQLite feedback write and offline/429/503 retention, keyboard, no-JS |
| Turnstile browser lifecycle | PASS with synthetic upstream/widget; not live Cloudflare evidence |
| Clubs/Events/Food/Hangouts/Marketplace browser scripts | PASS; explicit test fixtures remain local; production empty data preserved |
| local D1 migrations | PASS, apply/reapply/real local SQL insert, including Wrangler4.169.1 rerun |
| Worker build | PASS, wrangler deploy --dry-run only;8.89KiB/gzip3.25KiB |
| feedback and Bot backup/restore |2/2 PASS using fresh synthetic DB paths, integrity and replay/claim/lease invariants |
| nine-width light/dark screenshots |99+99; no document overflow/script errors |
| accessibility follow-up / hash regression |See latest acceptance-light/dark reports; do not infer pass from screenshots alone |
| Lighthouse13.6.0 mobile home on local artifact |Performance99, Accessibility100; branded link mismatch fixed and rerun confirms removal |
| npm audit |root/Bot/tooling0 known vulnerabilities after updates |
| secret patterns |0 matches across selected10 commits and nonignored source; limited patterns only |
| git diff --check |PASS after inherited EOF whitespace cleanup; Windows LF/CRLF notices are not test failures |

No dedicated lint script exists; type/static/build checks are recorded accurately, not called a separate lint PASS. Remote GitHub Linux CI was edited but not run. No real load test, full penetration test, official WCAG certification, full secret entropy scan, public TLS/PQC negotiation, live Turnstile, real Discord matrix or ARM64/systemd execution has been performed.

Lighthouse remaining diagnostics include render-blocking CSS, dependency waterfall, simulated main-thread input-delay estimate and local-server cache/compression limitations. They do not justify deleting product functions to chase scores. These scores are not measured production CDN performance.

Initial failures were retained and investigated: absent frontend/dist after running only build:pages (command sequencing), actual320/390 orbit overflow, Bot TS1294 parameter properties, production challenge fail-open before implementation, source attribution absent before integration, and real axe contrast/label findings. Final fixes were verified with targeted reruns rather than claiming those initial runs passed.

## Lighthouse reproduction
Install the measurement tool into ignored local storage only: `npm install --prefix .local/lighthouse-tools --ignore-scripts lighthouse@13.6.0`, then `node scripts/check-lighthouse-local.mjs`. Windows defaults to Edge; other hosts must provide CHROME_PATH. JSON/HTML report is .local/lighthouse/pilot.report.*. This is a local homepage mobile simulation, not production/CDN benchmarking.

Final follow-up: acceptance-light/dark each22 captures PASS,0 page errors,0 overflow,0 selected axe violations and0 exact PNG regressions (44 total). WCAG2.1 A label findings were fixed, not excluded. Actual Worker D1 binding changes1/0 verified through getPlatformProxy with remoteBindings=false/envFiles=[]/persist=false; Wrangler CLI intentionally omits this metadata. Failed CLI-shape assertions and a deprecated direct-Miniflare probe were investigation attempts, not product passes.

## Phase II exact commands and results

```text
gh api repos/seraphforge/aeust-life
  -> full_name nagitw/aeust-life
gh api repos/nagitw/aeust-life/branches --paginate
  -> main1bcfa41, feature/events-v0.3 1e9e6bd
gh pr list --repo seraphforge/aeust-life --state all --limit 100 --json number,title,headRefName,headRefOid,baseRefName,state,url,author
  -> []
gh api repos/seraphforge/aeust-life/actions/artifacts --paginate
  -> total_count0
gh api repos/nagitw/aeust-life/deployments/7273078074/statuses
  -> known main deployment success; no alternate Cloudflare endpoint
node backend/tooling/node_modules/wrangler/bin/wrangler.js whoami
  -> unauthenticated; no login or resource creation performed
node --test --test-isolation=none tests/demo-auth.test.ts tests/pilot-governance.test.ts tests/api.test.ts tests/turnstile.test.ts tests/migration.test.ts tests/backup.test.ts
  ->27 PASS at initial integration (before extra shared-IP case)
node --test --test-isolation=none tests/demo-auth.test.ts tests/pilot-governance.test.ts tests/pi-tools.test.ts tests/staging-readiness.test.ts
  ->12 PASS,1 POSIX permission/symlink SKIP on Windows
node --test tests/turnstile.test.ts
  ->3 PASS; simulated Siteverify/NAT, real local SQLite, not live cloud evidence
npm run check:tests
  ->PASS
npm run test:d1
  ->PASS local migration/reapply, persistence, deleted-token replay guard, binding metadata, disposable rollback/reapply
node scripts/pilot-controls-demo.ts
  ->local synthetic auth/retention/delete/revocation/audit rehearsal PASS
node scripts/verify-pqc-local.mjs
  ->actual local TLS1.3 / X25519MLKEM768 / cert Verification OK
node scripts/verify-staging-tls.mjs
  ->BLOCKED, no STAGING_ORIGIN, no network request
node scripts/check-staging-readiness.mjs
  ->BLOCKED, placeholder origin/zone/UUID/public widget key
"C:/Program Files/Git/bin/bash.exe" -n ticket-bot/deploy/install-pi.sh
"C:/Program Files/Git/bin/bash.exe" -n ticket-bot/deploy/rollback-pi.sh
  ->syntax PASS only, not ARM64/systemd execution
git diff --check
  ->PASS
```

API/controls test groups overlap; no summed total is claimed. No new packages, paid services, global UI changes or original Bot runtime changes. Source protection and final commit reference are verified before final report. Readiness remains NO-GO.
