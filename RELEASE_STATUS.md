# AEUST Life Pilot1.0 — Release status

Current Phase: local integration/QA checkpoint; remote and school acceptance gates remain blocked. **Release Readiness: NO-GO.** Pilot1.0 is not complete and no candidate tag is eligible.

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

## Verified Results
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
Two asynchronous questions remain pending: alternate full-version source and school identity/account scope. No Cloudflare staged-resource/account configuration, demo domain, test Discord guild or Raspberry Pi access verified. No production permission inferred.

## Security Findings
Initial known dependency High findings were fixed (website5, tooling1). Scoped independent anti-bot review found no Critical/High/Important defect; full application/remote audit is incomplete. Website accounts/admin/MFA are MISSING; optional web-ticket bridge is unwired. Bot signal handler does not prove in-flight draining. Retention policy remains pending. PQC platform availability is not a measured end-to-end guarantee.

## Changed Files
See docs/release/changed-files.txt for reviewed integration snapshot paths. It includes inherited user work preserved on this branch, not all newly authored by this task. The four unconnected ticket-bot/.dorm-v2 source/test files remain preserved but excluded from release snapshot. Local backups, DBs, screenshots and tooling caches remain ignored.

## Git Commits
Base1bcfa41f1589a799845860df148b6736448b6ab6. Integration code checkpoint:8b100d820cb88725c30b5bc81804d8855610bb56 (141 reviewed snapshot paths, including preserved inherited features). Original100-file backup hash recheck PASS after staging. No push/merge/candidate tag/deployment.

## Next Action
Review this concrete checkpoint and resolve identity/source/staging/device/school blockers. No subjective progress percentage: mandatory acceptance scope is still open. Full evidence and limitations: ACCEPTANCE.md and docs/release/{test-report,security-report,ui-regression,known-issues,release-notes}.md.
