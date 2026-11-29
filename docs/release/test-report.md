# Test report — pilot integration checkpoint

This report records local execution only. Old 2026-10-29 report results were not reused as current evidence.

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
