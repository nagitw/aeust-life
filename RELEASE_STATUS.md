# AEUST Life Pilot1.0 — Release status

Current Phase: Phase V Staging acceptance following PR #1 merge (`88d365f428545e8a328fbf95950453574325e1cd`) into `release/pilot-1.0`. **Production Readiness: NO-GO.** Staging-only Pages deployment and remaining security acceptance are tracked in `docs/release/phase-v-staging-acceptance.md`; Production, resource creation, D1 schema changes, secret changes, and separate API Worker deployment remain out of scope.

## Phase V Staging acceptance
- PR #1 head `e19a5e28be6537153a11456fabf8f392296f2e49` merged as `88d365f428545e8a328fbf95950453574325e1cd`. All review threads were resolved; post-merge CI run `46697868985` passed.
- Recorded the existing Pages production deployment, immutable URL, API Worker version, and exact Dashboard rollback target before upload. The rollback record and deployment scope are in `docs/release/phase-v-staging-acceptance.md`.
- Deployed existing Pages project `aeust-life-staging`; deployment `2eda4a12-5d38-4d7a-8b78-27db7dadd5f5`. 12 routes passed at 360/768/1440px in Light and Dark (72 checks); CSP and `nosniff` were present.
- Live Staging D1 schema/migrations were inspected and one synthetic CRUD fixture was inserted, updated, read, and precisely deleted; absence was verified. No schema changes or real student data.
- TLS 1.3 / `X25519MLKEM768` negotiated successfully after deployment with hostname certificate verification. Unauthenticated Demo session returned 401 and a hostile-Origin login request returned 403.
- Real Turnstile challenge, authenticated Demo Session/RBAC, application-level CRUD, rate-limit threshold, and replay remain unverified; the browser could not resolve the dynamic challenge host. Details and rollback procedure are in the Phase V report.

## Phase IV UI/UX
- Remote release HEAD and tree both verified exactly against `34aa58f30539fffbad4a1ba605927ed720bd07ce`; work is isolated in a clean feature worktree. The original audit workspace and its uncommitted changes remain untouched.
- Available GitHub refs do not identify separate complete GitHub Agent and Codex releases. The older `main` snapshot omits content and demo functions present in the selected release baseline; it was not merged over the newer release.
- Added saved Light/Dark/System themes, early theme application, OS/system and cross-tab synchronization, shared semantic surfaces, responsive site-wide navigation and explicit-theme Turnstile refresh with challenge-token invalidation.
- Final local checks: frontend/backend/test type checks, root69/70 tests (1 Windows POSIX-only skip), Pages + built-HTML checks, isolated production-artifact HTTP/browser, theme-aware feedback/Turnstile, demo CRUD/session workflow, and five guide interaction suites all pass. Light and dark captures each cover 11 routes × 9 viewport widths; selected axe checks report 0 violations. Full commands, counts and limitations are in `docs/release/test-report.md`.
- Saved eight synthetic home/feedback screenshots at 375px and 1440px across both themes under `docs/release/phase4-ui/` for the PR.
- No production deployment or Cloudflare resource mutation is authorized or performed. Await human review and acceptance before any staging/production deployment.

## Completed Tasks
- Fetched/inventoried available Git refs and clean alternate worktree; compared main and preserved working version, with actual Playwright screenshots.
- Preserved100 dirty/untracked paths in original .local/pilot-backup-20261130 and copied to managed isolated worktree; copied files SHA-256 matched. Original checkout remains intact.
- Isolated release/pilot-1.0 at C:/Users/0ping/.codex/worktrees/e115/aeust-life, base1bcfa41.
- Kept richer existing feature implementation, avoided unreviewed branch merge; preserved safe alternate events-source attribution.
- Fixed measured mobile orbit overflow; unified existing semantic light/dark surfaces and measured ARIA/contrast/label issues.
- Implemented nonlocal Turnstile validation, client lifecycle and atomic concurrent replay prevention with existing D1 primary key, no Schema migration.
- Updated vulnerable dependencies within existing major versions; added regression/accessibility evidence to existing CI.
- Wrote architecture/acceptance/governance, Free-tier/PQC, Pi service/runbook and release reports without duplicating existing canonical design/privacy/deployment docs.
- Prepared44-image offline evidence fallback; no server needed to open .local/pilot-offline-demo/index.html.

## Verified Results — trusted Phase I checkpoint (no unnecessary full rerun)
- Frontend/backend/test TypeScript checks PASS; frontend0 errors/warnings/hints.
- Root tests48/48 PASS (includes2 synthetic backup/restore drills); Bot check/build and83/83 offline tests PASS.
- Static and Pages builds12 pages PASS; link/asset/CSP/404/base-path checks PASS.
- Real isolated SQLite browser feedback write; offline/429/503 retention, keyboard/no-JS and synthetic Turnstile lifecycle PASS.
- Existing Clubs/Events/Food/Hangouts/Marketplace browser scripts PASS; empty real inventories preserved.
- Final light99 + dark99 route/width captures: no document overflow or script errors, all11 routes present at all9 requested widths.
- Follow-up44 captures at375/1440 across both modes: full selected WCAG2 A/AA +2.1 A/AA axe checks PASS (home skip-link focus included),44 exact PNG hash comparisons PASS. Not cross-browser/perceptual certification.
- Lighthouse13.6.0 local mobile homepage: Performance99, Accessibility100. No production score claimed.
- Wrangler4.169.1 local D1 apply/reapply/persistence PASS; actual Worker D1 binding returns changes1 for new and0 for repeated primary key. CLI JSON omits changes; test uses explicit remoteBindings=false platform proxy to verify API shape.
- Worker dry-run PASS, no deploy. Root/Bot/tooling npm audit0 known vulnerabilities after fixes.
- Selected secret-pattern scan:0 matched files across10 known-ref commits and nonignored working source; limited scan, not proof of absence.
- Git diff whitespace check PASS; CI/deploy YAML parsed successfully. Remote Linux CI NOT run.

## Remaining Tasks
- Confirm missing complete alternate agent version/source; inspect intended role of preserved unconnected .dorm-v2 fragment.
- Resolve school website identity/SSO/account/admin/MFA scope, then implement/test only approved architecture.
- Provision and validate independent staging/demo Worker/D1/widget/secret/HTTPS origin with synthetic accounts; real Siteverify/CSP, shared-NAT rates, authorization and quota measurements.
- Obtain real Discord test-guild role matrix, Raspberry Pi ARM64/systemd/restart/recovery/Tailscale and production-volume backup evidence.
- Approve controller/contact/retention/deletion/moderation/terms/incident roles and public notices before student collection.
- Verify actual project TLS1.3/X25519MLKEM768 boundary; complete real-device/assistive-tech acceptance, public demo/QR and school20-minute acceptance.
- Create a reviewed RC/tag only after mandatory gates; production deployment/DB/permission/destructive/paid changes require separate explicit approval.

## Blockers
Pending: exact alternate-version source, Cloudflare login/account/zone/staging hostname plus approval packet B1–8, authorized Pi SSH target/test guild, and school identity/governance decisions. Repository rename to nagitw/aeust-life verified; full GitHub branch/PR/artifact/deployment search performed. Historical Phase II: Wrangler was unauthenticated. Phase III now verifies OAuth works from the isolated worktree; see latest section. No external approval inferred from elapsed time.

## Security Findings
Initial known dependency High findings were fixed (website5, tooling1). Scoped independent anti-bot review found no Critical/High/Important defect; full application/remote audit is incomplete. Website accounts/admin/MFA are MISSING; optional web-ticket bridge is unwired. Bot signal handler does not prove in-flight draining. Retention policy remains pending. PQC platform availability is not a measured end-to-end guarantee.

## Changed Files
See docs/release/changed-files.txt for reviewed integration snapshot paths. It includes inherited user work preserved on this branch, not all newly authored by this task. The four unconnected ticket-bot/.dorm-v2 source/test files remain preserved but excluded from release snapshot. Local backups, DBs, screenshots and tooling caches remain ignored.

## Git Commits
Base1bcfa41f1589a799845860df148b6736448b6ab6. Integration code checkpoint:8b100d820cb88725c30b5bc81804d8855610bb56 (141 reviewed snapshot paths, including preserved inherited features). Original100-file backup hash recheck PASS after staging. No push/merge/candidate tag/deployment.

## Next Action
Review this concrete checkpoint and resolve identity/source/staging/device/school blockers. No subjective progress percentage: mandatory acceptance scope is still open. Full evidence and limitations: ACCEPTANCE.md and docs/release/{test-report,security-report,ui-regression,known-issues,release-notes}.md.

## Phase II Completed / Verified
- Read-only GitHub recovery: repo redirects to nagitw/aeust-life; only known main/events heads,0 PRs/artifacts/forks, no new complete version. Current Pages URL returns200; legacy seraphforge Pages URL404. No new merge/worktree/UI rewrite justified.
- Demo-only Node auth implements generated synthetic identities, scrypt code hashes, hashed random sessions, role checks, expiry/revocation/account deletion and bounded per-account login attempts; no public or formal school authentication endpoint.
- Additive migration0002 + demo governance: retention disabled unless explicitly set, admin-only retention/delete/review/audit, atomic audit+delete rollback, deletion tombstones protect against valid-token replay. No remote migration applied.
- Pi installation/rollback/backup/health/log examples prepared. Plan default, exact reviewed release, fresh-install refusal, exact /usr/bin/node validation, no automatic registration/start. Backup CLI WAL/no-overwrite verified; systemd rollback guard tested using actual Bash helper and mocked states.
- Final new-controls suite:12 PASS,1 explicit POSIX SKIP. Earlier affected API/backup/migration/auth/governance suite27 PASS (overlaps new controls; not additive coverage). Turnstile/NAT model3 PASS. Test TypeScript PASS, Bash/JS syntax checks and git whitespace PASS.
- Local D1 migration0002 apply/reapply, post-deletion replay denial, actual binding metadata and disposable schema rollback/reapply PASS. This is not remote D1 CRUD/rollback proof.
- OpenSSL3.5.9 performed an actual loopback TLS1.3 handshake, X25519MLKEM768, TLS_AES_256_GCM_SHA384, certificate verification OK. Staging probe BLOCKED with no endpoint; edge/origin/D1/Discord independently unverified.
- Local synthetic controls rehearsal PASS. Staging readiness checker correctly BLOCKED on placeholder origin/zone/UUID/public key; tested against production targets, shared namespaces and embedded secrets.
- Scoped independent review: Pi backup/runtime/rollback defects corrected; no remaining important finding in reviewed scope. Real ARM64, POSIX permissions and actual Discord/systemd still unverified.
- No198 screenshot rerun or Bot83-test rerun; no global UI, Bot runtime or dependency change. Original trusted48/83/198/44/Lighthouse/audits are preserved rather than presented as new runs.

## Phase II Required Decisions / Readiness
User: supply missing version source or confirm known events branch; approve/account-login/hostname for docs/release/phase-2-blockers.md B1–8; supply exact authorized Pi SSH alias/host/user/port and test guild. Do not paste secrets.
School: confirm pilot account/admin scope, actual approved SSO protocol/provider/contact, minimal subject/eligibility/role lifecycle, admin MFA/test accounts, controller/contact/retention/deletion/moderation/incident authority. No provider or legal responsibility assumed.
Staging readiness: **PREPARATION ONLY / BLOCKED** pending account/domain/widget/UUID/secrets and explicit external-operation approval. Production: **NO-GO**. No public demo auth, live Turnstile matrix, Staging PQC or Pi deployment claimed.
Exact commands/evidence, integration/source conclusions and approval scope: docs/release/phase-2-blockers.md. Phase II code checkpoint:cd17dcd13ffb3e25e07a6780bd14ef02163b3133 on release/pilot-1.0, based on de9dfff. Original100 paths SHA-256 recheck PASS. No external resource or production state changed.
## Phase III Read-only Inventory / Approval Gate
- Confirmed isolated worktree release/pilot-1.0 at386306a; original100 files SHA-256 unchanged. Preserved .dorm-v2 fragment remains untracked.
- Wrangler4.169.1 OAuth works here; intended account IDc4d0a04e873e0f56ddad68241dfae0c0. No credentials printed/committed.
- Live GET/CLI inventory:0 D1,0 Pages,0 Workers,0 Turnstile,0 DNS zones. Subscriptions API returns no plans; no billing/permissions changed. Pages custom-list pagination400 preserved; authoritative Wrangler CLI returned[].
- Existing Astro static + Worker/D1/rate-limit architecture retained. Pages lacks existing ratelimits binding in installed validator; recommend existing Worker behind a minimal Pages API service-binding proxy on pages.dev because no zone is available. No SSR migration or third UI.
- Local ignored config drafts use requested names aeust-life-staging-db / aeust-life-staging / aeust-life-staging-api; no UUID/sitekey invented. Proposed pages.dev URL is not a deployed URL.
- Public Demo login is still absent; Node demo-local model cannot be claimed as a deployed Worker login. Worker-compatible adapter/security tests remain a B6 gate, without selecting formal SSO.
- Official Free quotas rechecked. Actual account historical usage/CPU unmeasured; no paid resources/upgrade.
- No remote create, migration, secret upload, deployment, DNS edit or Production write. No unrelated large tests rerun.
- Concrete B1–B8 impact/commands/Free budget and exclusions: docs/release/phase-3-activation.md. Request human approval before external mutations. DemoNO-GO; ProductionNO-GO.