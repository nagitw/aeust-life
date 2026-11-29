# Phase II blocker resolution — evidence and approval packet

Base: de9dfff. No original dirty source file modified. No remote mutation, cloud resource creation, secret upload, SSH attempt or deployment has been performed.

## A. Alternate-version recovery
The repository redirects from seraphforge/aeust-life to **nagitw/aeust-life**. Read-only gh authentication works; connected GitHub plugin cannot search the old name, so the existing gh login was used. No remote URL was rewritten.

Search evidence:
- `gh api repos/seraphforge/aeust-life`: full_name=nagitw/aeust-life.
- `gh api repos/nagitw/aeust-life/branches --paginate`: only main1bcfa41 and feature/events-v0.3 1e9e6bd.
- `git ls-remote origin 'refs/heads/*' 'refs/pull/*/head'`: same two heads, no PR refs.
- `gh pr list --repo seraphforge/aeust-life --state all --limit100 ...`:[]; artifacts total_count0; forks[]; only environment github-pages.
- Actions history includes the three known event commits and main commits; no other code branch/agent run source. Latest events run40116648579 failed; it is not a verified alternate release.
- Latest Pages deployment7273078074: main1bcfa41, success, legacy environment_url https://seraphforge.github.io/aeust-life/. Current Pages API advertises https://nagitw.github.io/aeust-life/.
- Existing worktrees/reflogs show original audit tree, this release tree, and clean detached1bcfa41 Kilo tree; no separate complete website was recovered.

Route/feature/UI comparison and file-level integration for the available main/events/dirty sources remain in phase-0.md and ui-regression.md; do not repeat198 captures. Safe sourceUrl integration is already complete. The .dorm-v2 fragment is preserved/unconnected, not a complete app. No new version means no new merge/worktree is justified.

Precise missing input: alternate repository URL plus branch/commit, PR number/head SHA, artifact/run ID containing the built website, or deployed preview URL. Confirm if the intended AI Agent version is simply feature/events-v0.3. Do not infer identity from tool names.

## B. Proposed external Staging operations — NOT APPROVED / NOT EXECUTED

Wrangler4.169.1 `whoami`: **not authenticated**. No account, zone, actual binding/secret or Staging endpoint could be inspected. No temporary account/deployment was used.

Operator must first identify/login to the intended existing Free account, approve exact staging hostname/zone and confirm existing production DB UUID differs. Do not paste tokens in chat. Real config is backend/wrangler.staging.jsonc (ignored); checked example stays placeholders.

Approval scope, in order:
1. Create D1 **aeust-life-feedback-staging**, record its UUID; no production DB access. Command from backend: `node tooling/node_modules/wrangler/bin/wrangler.js d1 create aeust-life-feedback-staging`.
2. Create Pages project **aeust-life-staging** and approved staging hostname/DNS mapping, preserving same-origin /api routing. Project command: `... pages project create aeust-life-staging --production-branch release/pilot-1.0`. Despite the platform's production-branch label, this is an independent STAGING project, never production student data.
3. Create a separate Turnstile widget restricted to the approved staging hostname, action feedback; set public key at build and TURNSTILE_SECRET_KEY through Wrangler secret store. Secret upload is a separate approved remote change; never commit or log values.
4. Fill/review exact origin/zone/route/UUID in separate config; environment staging, Worker **aeust-life-api-staging**, namespaces2001/2002, source60/min and aggregate120/min. `node scripts/check-staging-readiness.mjs backend/wrangler.staging.jsonc` must pass local validation. Operator still verifies account/secret/binding isolation independently.
5. Apply migrations0001 and0002 **only to the new staging database**, with reviewed config: `... d1 migrations apply aeust-life-feedback-staging --remote --config wrangler.staging.jsonc`.
6. Build approved frontend with real staging public widget key, deploy staged Worker and staged Pages artifact. Commands: `... deploy --config wrangler.staging.jsonc` and `... pages deploy ../frontend/pages-dist --project-name aeust-life-staging --branch release/pilot-1.0`. Actual routing/DNS choices require exact hostname/zone first.
7. Execute database/staging/crud-smoke.sql against ONLY this staging DB after approval; read the same named synthetic row in a new invocation to establish persistence, then explicitly delete only phase2-synthetic-smoke-v1. Record results. Never seed real student data or create public feedback read access.
8. Schema rollback rehearsal uses a separate disposable staging clone with no real data/audit/tombstone rows, not production. Inverse0002 is database/rollback/0002_pilot_governance.sql; D1 migration history is not automatically reversed. Reapply raw0002 after rehearsal so schema/history agree. Application rollback normally retains audit/replay metadata; no DROP script runs on live service.

No `--remote`, create, deploy, secret put, DNS edit or actual CRUD command above was executed. Approval is pending, not implied by time elapsed.

### Real Turnstile acceptance (pending endpoint/widget)
Operator/browser obtains challenges without posting tokens to chat/logs. Matrix: valid→201; missing/invalid/expired (>300s)/wrong-host/wrong-action→403; unavailable Siteverify/config→503; replay→rejected by Siteverify or409; concurrent accepted challenges→one row; exhausted limit→429 with Retry-After. Use synthetic content and verify D1 by scoped operator query, not public read API. Deliberate upstream-failure/config toggles require approved staging-only fault injection. Expiry can use a manual retained test token; do not mistake a unit mock for live expiry evidence.

Shared campus IP: use two separate test browser sessions under same NAT, distinct real challenges and identities. At low rates both succeed; coarse source cap and aggregate cap must be measured in staging and tuned from actual demand. Existing limiter is approximate, not a global daily quota cap. Website login/register limits remain inapplicable until formal identity architecture exists.

## C. PQC evidence
Git OpenSSL3.5.9 advertises X25519MLKEM768. `node scripts/verify-pqc-local.mjs` performed a real loopback TLS1.3 handshake: TLS_AES_256_GCM_SHA384, groupX25519MLKEM768, certificate verification OK, Ed25519 certificate signature. This is **local toolchain lab evidence only**, not a Cloudflare handshake or post-quantum authentication.

`node scripts/verify-staging-tls.mjs` currently reports BLOCKED (no STAGING_ORIGIN) and makes no network request. After approved staging exists, set STAGING_ORIGIN to the exact HTTPS origin, OPENSSL_PATH if needed and a trusted TLS_CA_FILE if the local trust store requires it. Probe forces TLS1.3/group and verifies certificate/hostname; it never disables trust verification. Output records command/result in .local/phase2/staging-tls.json. Cloudflare account settings still need operator observation.

Boundaries: browser/client→edge pending; edge→origin pending/not applicable to pure Pages static origin; application encryption not introduced; D1 storage not independently PQC verified; Discord transport not measured. No whole-system PQC claim.

## D. Pi readiness
Tailscale runs and shows several Linux peers, but none is an explicitly authorized Raspberry Pi SSH target. No SSH config alias/key inventory was available; no host/user/port was guessed and no SSH command attempted. Need exact authorized alias/host/account/port and test guild.

New deploy helpers: install-pi.sh (plan default, exact reviewed commit, Debian/aarch64/Node24.13+ checks, fresh install only, no auto-start/register), rollback-pi.sh (plan default, verified existing SHA, code symlink only, requires service stopped, no DB restore/start), backup-sqlite.mjs (SQLite online backup/integrity/no overwrite), health-check.mjs (process+lease, explicitly not Discord roundtrip), namespaced journald example. Bash syntax/backup synthetic tests pass; ARM64/systemd/permissions/rotation/Discord acceptance remain unperformed.

After connection details, authorized read-only inventory: uname, /etc/os-release, node/npm/systemd versions, service state/config metadata, filesystem space, Tailscale state. Do not dump EnvironmentFile, tokens, databases or student content. Installation/service-account/permission edits, command registration, Bot login/start and synthetic test-ticket closure each require approved scope. Reuse /setup,/reply,/close,/recover and existing83-test Bot; no rewrite or D1 management credentials.

## E. Identity boundary and school minimum decisions
Existing formal website authentication remains MISSING. Public Worker only accepts anonymous feedback. Discord fresh-role checks are separate, and optional web-ticket modules remain unwired. No Google/Microsoft/LDAP assumption or formal identity provider was introduced.

Executable isolated model: scripts/demo-auth.ts + scripts/pilot-controls-demo.ts. Three generated synthetic Demo identities, Node-native scrypt credential hashes, random256-bit opaque session tokens stored only as SHA-256 digests,30-minute expiry, logout/revocation, server-owned student/admin roles and account-level5 failures/5minutes. Session count and metadata audit memory are bounded. Only demo-local constructor mode is accepted. Demo login codes are generated in process and never printed/stored in logs; no public authentication endpoint, browser cookie/session integration or production Worker import exists. This is a tested local Demo authentication model, **not a publicly usable school login**.

Future approved HTTPS Demo adapter must use independent storage/secrets, explicit DEMO banner, Secure/HttpOnly/SameSite cookies (or reviewed short-lived bearer handling), same-origin/CSRF checks and no browser persistent token storage. It must not be wired into production as a substitute for school identity. Public demo authentication remains BLOCKED by endpoint/deployment approval and adapter review.

School only needs to answer:
1. Required pilot roles/features: anonymous information/feedback only, or student accounts and management UI mandatory?
2. Available approved protocol/provider and technical contact (OIDC discovery/JWKS or SAML metadata if offered); no password/LDAP assumption.
3. Stable nonpersonal subject identifier, minimal eligibility attributes, lifecycle/revocation rules, and who grants/revokes admin roles.
4. Administrator MFA requirement, test-tenant/test-account availability and callback/logout URLs permitted.
5. Responsible entity/controller/contact and retention/deletion/incident/moderation authority.

## F. Executable governance and limits
New additive migration0002 adds created_at index, pseudonymous admin audit metadata and330-second challenge tombstones. Triggered deletes remove feedback text while retaining only challenge identifier long enough to block replays; normal Worker INSERT OR IGNORE remains atomically guarded. No migration has been remotely applied.

scripts/pilot-governance.ts is **Node/SQLite Demo-only**, not a D1 Worker authorization adapter. Admin sessions authorize retention preview/apply, targeted feedback deletion, review marking and paginated latest100 audit rows. No raw content/session/code enters audit. Delete and audit are one transaction; simulated audit failure rolls back deletion. Reviewed status is represented in audit rather than a public moderation UI. Retention accepts explicit integer1–3650 days; unset/empty is disabled.90days in the synthetic rehearsal is a test value, not school policy.

| Data/store | Minimization / technical control | Policy still required |
|---|---|---|
| Feedback text/type/time/ID | Existing anonymous model; no student-ID/contact fields; scoped deletion and indexed retention | School purpose/contact and retention approval |
| Challenge tombstones | ID only,330s guard; expired rows pruned during configured retention operation | Scheduled cleanup/operational approval before production |
| Admin audit | Actor/target digests, fixed reason/action, count/time, no content/token | Access, audit retention and deletion exceptions |
| Demo auth | Synthetic users only; in-memory sessions/revocation and account deletion | Public adapter not implemented; formal SSO undecided |
| Bot SQLite | Existing minimal IDs/state/claims/lease; native backup helper tested | Approved metadata/channel/log retention, real Pi restore |
| Backups/platform logs | Private SQLite backup, no-overwrite, integrity check; namespaced journald proposal | Owner, schedule, retention, erase/restore controls |

Account deletion for formal school users cannot be implemented truthfully before such accounts/provider exist. Demo account deletion revokes all sessions and is verified. Anonymous-feedback deletion requires school-owned request verification/contact; do not publish contents or invent an ability to identify anonymous authors. Backup deletion and D1 Time Travel treatment require policy/platform evidence, not just deleting a live row.

Incident response extends RUNBOOK.md: appoint school owner/contact, classify/sanitize event, preserve restricted evidence, approve staging/production containment, rotate affected secrets via operator without posting values, validate recovery and document notification decision. No external incident notification or credential rotation was performed.

### Review corrections / environment limits
Scoped read-only review found no important Demo-auth/governance issue, and identified Pi helper issues. Backup now reserves destination atomically0600 before copying; existing/symlink paths are rejected. Incomplete private outputs are retained on failure for operator review, never silently deleted or reported successful. Parent backup directory must be operator-controlled against path-replacement attacks.
Installer validates the exact /usr/bin/node used by service. Rollback uses an explicit inactive/dead/no-pending-job guard, rejecting auto-restart/deactivating/query failures; code is never switched across an unconfirmed stop. Mocked systemctl tests exercise the actual sourced Bash guard. POSIX mode/symlink test is explicitly SKIP on this Windows host; Linux/Pi CI/device execution remains required. No service account, privilege, real secret file or live Bot was changed.


Live Pages HTTP recheck: https://nagitw.github.io/aeust-life/ returns200, server GitHub.com; legacy https://seraphforge.github.io/aeust-life/ returns404. These are not Cloudflare staging endpoints or a newly recovered version.

### Exact pending Wrangler commands (NOT executed)
Run from backend after the identified Free account, separate config/hostname and operation approval are confirmed. Inspect existing names first; do not overwrite/delete existing resources or auto-select another account.

```powershell
node tooling/node_modules/wrangler/bin/wrangler.js d1 list
node tooling/node_modules/wrangler/bin/wrangler.js pages project list
node tooling/node_modules/wrangler/bin/wrangler.js d1 create aeust-life-feedback-staging
node tooling/node_modules/wrangler/bin/wrangler.js pages project create aeust-life-staging --production-branch release/pilot-1.0
node tooling/node_modules/wrangler/bin/wrangler.js secret put TURNSTILE_SECRET_KEY --config wrangler.staging.jsonc
node tooling/node_modules/wrangler/bin/wrangler.js d1 migrations apply aeust-life-feedback-staging --remote --config wrangler.staging.jsonc
node tooling/node_modules/wrangler/bin/wrangler.js deploy --config wrangler.staging.jsonc
node tooling/node_modules/wrangler/bin/wrangler.js pages deploy ../frontend/pages-dist --project-name aeust-life-staging --branch release/pilot-1.0
node tooling/node_modules/wrangler/bin/wrangler.js d1 execute aeust-life-feedback-staging --remote --config wrangler.staging.jsonc --file ../database/staging/crud-smoke.sql
```

Turnstile widget/domain/DNS creation details depend on supplied account/hostname/zone and are still pending operator approval. Secret put prompts privately; never pass a value on a command line or in chat. The commands above are an approval checklist, not an automatic deployment script. CRUD deletion and disposable rollback require their explicitly reviewed target/scope; no production identifiers may be substituted.

Phase II code checkpoint:cd17dcd13ffb3e25e07a6780bd14ef02163b3133, parent de9dfff. Original100 source paths rechecked byte-for-byte/SHA-256 unchanged. Independent review findings corrected and final scoped review has no remaining important finding. All external approvals/access questions remain unanswered at checkpoint; no remote action, SSH guess, credential upload, new deployment or RC tag occurred. Production remains NO-GO.
