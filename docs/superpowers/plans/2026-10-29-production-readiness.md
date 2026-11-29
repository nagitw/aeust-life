# Production readiness repair plan

Goal: preserve existing routes and UI while repairing release blockers. Spec: user's production audit request in this session.

Architecture: keep Astro's `/aeust-life/` base and same-origin `/api/*` Worker. Package Cloudflare files under that base; keep GitHub Pages as manually triggered preview only. No production mutations, secrets, new packages, or unrelated refactoring.

Initial state: main with 15 modified tracked files and existing untracked frontend/tests/tooling/ticket-bot work. Created audit/production-readiness; preserve all pre-existing work, do not stage it.

- [x] Reproduce missing Cloudflare base-path files using built HTML assertions; active-navigation defect confirmed by source and verified after repair.
- [x] Add Cloudflare packaging, headers/404/root redirect; retain original GitHub output.
- [x] Repair active navigation and include all generated HTML in link/CSP verification.
- [x] Gate manual preview publication with checks; add Bot and Cloudflare artifact/browser checks to CI.
- [x] Run existing checks, tests, builds, D1 and browser suites; add isolated HTTP/browser fixture hosting for existing integration tests.
- [x] Record findings, exact results, limitations, deployment and rollback instructions in docs/production-readiness-audit-2026-10-29.md and docs/deployment.md.

Review focus: base-path assets and 404; real failure retention; secret-safe logs; Ticket privacy across roles and restart; stale artifacts and release gates.

Ruling: user explicitly requested direct safe fixes, so no extra design approval. Existing dirty workspace is the audit target; no worktree excluding those changes. No automatic commit of pre-existing/untracked application work.

Independent review: departed-owner recovery blocks startup (High); repaired with explicit Discord 10007 handling and 2 regression tests, full Bot suite 81/81. CI browser gate and locked tooling install added. Deferred Low: reusing the Pages output root can retain manually placed files; publish from a clean checkout. Browser regression found mobile hero intrinsic grid sizing; repaired with minmax(0,1fr), 30 responsive route checks passed.
