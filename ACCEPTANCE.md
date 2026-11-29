# Pilot acceptance ledger

Release decision: **NO-GO**. This ledger separates measured local results from unperformed remote acceptance. Do not create a release-candidate tag until all mandatory blockers are resolved. No percentage is reported while scope/identity decisions remain open.

| Gate | State | Evidence / remaining requirement |
|---|---|---|
| Preserve original user work | VERIFIED | 100-path backup + copied-file SHA-256 comparison; original checkout retained |
| Isolated release branch | VERIFIED | release/pilot-1.0 in managed worktree |
| Identify all alleged agent versions | BLOCKED | available refs inventoried; separate complete AI Agent source not confirmed |
| Actual baseline/integration captures | VERIFIED | .local/release-ui/main and pilot-fixed; 99 captures each; main missing housing recorded |
| Nine-width document overflow | VERIFIED | pilot-fixed 99 route/width checks; light mode before later changes |
| Full visual regression incl. dark | PARTIAL | light/dark99+99 captures;44 matching hash comparisons and axe follow-up PASS; full human/cross-browser review pending |
| Type checking | VERIFIED | frontend/backend/test types pass after Turnstile integration |
| Website unit/API tests | VERIFIED | 48/48; includes negative security cases and concurrent replay persistence |
| Static/Pages build and route checks | VERIFIED | 12 pages; Pages artifact check pass; updated dependency build PASS |
| Feedback actual local persistence | VERIFIED | isolated SQLite + browser success, offline/429/503 preservation |
| Local D1 migrations | VERIFIED | local Wrangler migration/reapplication/insert pass; Wrangler4.169.1 rerun + actual binding replay metadata PASS |
| Cloudflare staging D1/API | BLOCKED | no staged resources or approved deployment |
| Turnstile actual widget/Siteverify | PARTIAL | code and isolated tests; no live widget evidence |
| Authentication / admin RBAC / MFA | BLOCKED | no existing implementation; identity/scope decision requested |
| Bot type/build/unit tests | VERIFIED | 83/83; TS1294 fixed without changing behavior |
| Actual Discord authorization matrix | BLOCKED | synthetic offline tests only; needs test guild/accounts |
| Pi ARM64/systemd operation | BLOCKED | template/guide only; no device access |
| Backup/restore drill | PARTIAL | 2 synthetic restore tests PASS; device/D1 recovery and measured RPO/RTO pending |
| PQC handshake | BLOCKED | no hostname; readiness inventory distinguishes platform support |
| Dependency High/Critical=0 | PARTIAL | all3 release trees0 known vulnerabilities after compatible fixes |
| Secret scanning | PARTIAL | selected10 commits/source pattern scan0 hits; not a full entropy scan |
| Accessibility/Lighthouse | PARTIAL | axe44 follow-up checks PASS; local mobile home Lighthouse99/100; real devices pending |
| Privacy/governance approved | BLOCKED | school controller/contact/retention/terms decisions pending |
| Public demo/QR/offline package | BLOCKED | no approved isolated public demo URL; offline evidence capture exists |
| Production release approval | BLOCKED | not requested until concrete reviewed candidate exists |

## School test matrix (synthetic accounts/data only)
- Student A/B: unrelated tickets and admin functions inaccessible; fresh role removal denies access.
- Developer: setup/reply/close/recover only in configured guild/channels. Administrator platform exception explained.
- Website: all main navigation/search/filter/empty/error states, real feedback INSERT and no public feedback read endpoint.
- Abuse: missing/expired/wrong-action/wrong-host/replayed challenge, network failure, 429 Retry-After, repeated clicks, shared-IP traffic.
- Devices: listed nine widths, light/dark, keyboard/screen reader, zoom and actual mobile browsers.
- Ops: isolated staging DB and credentials; service crash/restart; backup integrity and isolated restore; rollback rehearsal.

## Twenty-minute demonstration (blocked until staged)
0–2 min: explain pilot scope, synthetic demo banner and privacy limits.
2–7: home/explore/clubs/food, filters and honest empty states; phone QR to approved demo URL.
7–11: synthetic feedback challenge and real staged DB persistence, rejection/429 without exposing private rows.
11–15: separate test-guild Student A/B isolation; Developer reply/recover; close only disposable synthetic ticket with approval.
15–18: security boundaries, dashboard aggregate health/free-tier budgets, PQC report with measured vs unverified distinction.
18–20: school checklist, remaining decisions and rollback. If network fails, show clearly dated local screenshots/video and test report; do not claim offline recording proves live availability.

## Phase II acceptance update

| Additional gate | State | Evidence |
|---|---|---|
| Search authorized GitHub repository including PR/artifacts/deployments | VERIFIED search / BLOCKED source | Rename nagitw; only known two branches,0 PRs/artifacts/forks; current Pages200/legacy404; no second full version recovered |
| Isolated Demo authentication model | PARTIAL | Executable Node model and synthetic rehearsal; expiry/roles/deletion/revocation verified, no public endpoint or school SSO |
| Retention/deletion/moderation/admin audit controls | PARTIAL | Demo-only guarded SQLite control plane, default-disabled retention, transactional audit, deletion replay tombstones; not a production D1 auth adapter |
| New migration / schema rollback | VERIFIED LOCAL | Wrangler local D1 apply/reapply, post-deletion replay prevention, isolated rollback/reapply preserving feedback; remote approval pending |
| Pi operational scripts | PARTIAL | Plan-default install/code rollback, backup/health/logging examples;12 new-control tests PASS with1 POSIX case SKIP; no actual device/systemd execution |
| PQC toolchain | VERIFIED LOCAL LAB | OpenSSL3.5.9 actual TLS1.3/X25519MLKEM768 handshake with cert verification; Cloudflare boundaries BLOCKED |
| Real Staging provisioning/CRUD/Turnstile | BLOCKED | Wrangler unauthenticated, placeholders rejected; B1–8 operation list prepared, no external approval/access |
| School governance decisions | BLOCKED | Minimal5-question decision list in phase-2-blockers.md; no legal/compliance certification claim |

Trusted prior48 website /83 Bot /198 responsive /44 follow-up results retained. No full UI or Bot rerun was needed; Phase II evidence is limited to changed controls, affected API/migrations and toolchain. Do not add overlapping test groups into an inflated total. Production remains **NO-GO**; no RC tag.

## Phase III activation gate

| Gate | State | Evidence |
|---|---|---|
| OAuth usable from actual release worktree |VERIFIED |Wrangler4.169.1 whoami from386306a/release/pilot-1.0 |
| Existing external-resource inventory |VERIFIED |D1/Pages/Workers/Turnstile/zones all0; CLI cross-check; no plan subscriptions returned |
| Correct same-origin staging architecture |PREPARED |Pages static + API-only service proxy to existing rate-limited Worker; no DNS zone required; not implemented/deployed yet |
| Free-tier/current usage |PARTIAL |Official limits rechecked, account inventory observed; actual usage/CPU remains unmeasured |
| External B1–B8 operations |AWAITING APPROVAL |Exact account/names/scope/commands in phase-3-activation.md; no resource or data changes performed |
| Public Demo login / live API / Turnstile / PQC |BLOCKED |Node local model and prior local tests are not live staging evidence |

Original100 source files rechecked unchanged; prior48/83/198/44 results preserved without unrelated reruns. Demo and Production both remain NO-GO before actual approved deployment and acceptance.
