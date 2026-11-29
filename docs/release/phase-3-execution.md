# Staging activation execution ledger

> Implementation follows approved B1–B8 inline. No additional production/paid authority.

Base acb2bb3. Preserve original100 dirty files. Reuse existing API/design/tests.

- [x] Create independent approved D1/Pages; region APAC assigned by platform.
- [ ] Apply0001/0002 remotely; no extra migration. Store ephemeral opaque Demo session metadata in separate namespaces of existing challenge_tombstones (same token-hash+expiry shape).
- [ ] Backend Demo routes: staging-only, real challenge verification on login/writes, opaque256-bit cookie token/HMAC-derived DB keys,30min expiry, server-owned users/roles, CSRF, per-account/IP/global limits, revocation, synthetic-only owner-scoped CRUD and admin review/audit.
- [ ] Thin Pages advanced-mode proxy: /api/* only, preserve request/security enforcement, fail closed; static ASSETS fallback.
- [ ] Stage-only Demo page through existing Astro Layout/tokens; no public credentials, no production SSO. Compact challenge where container narrower than300px.
- [ ] Focused failing→passing Node/SQLite tests, type checks, dry-run/package verification and independent security review.
- [ ] Create real restricted Turnstile widget; generate secret credentials privately and upload only to staging Worker. Do not print any raw secret/session/login code.
- [ ] Deploy private Worker (workers_dev/preview false), secrets, then Pages. Verify public API/login/RBAC/CRUD/persistence/challenge/rate behavior and targeted responsive routes.
- [ ] TLS/PQC and aggregate usage; rollback reference; release/acceptance evidence. Production always NO-GO.

Ruling: random256-bit Demo codes are capabilities, not human passwords; Web Crypto SHA-256 validates codes, HMAC-SHA256 namespaces opaque session keys with a private stage-only secret. No custom cipher, JWT, formal provider or scrypt on Free Worker CPU. Raw codes remain only in operator-private local delivery file; cookie tokens never logged.

## Predeployment verification checkpoint
- B1: D1 aeust-life-staging-db578848a2-c103-4238-b4bd-f0160b8f50e7 created; platform assigned APAC.
- B2: Pages aeust-life-staging created. Initial CLI delegation failed without changes; documented --force project-create bypassed delegation, then succeeded. Do not reuse --force for deployments.
- B3: migrations0001/0002 applied remotely, both confirmed in d1_migrations. No extra migration/schema required for distributed Demo sessions: separate opaque token metadata namespaces reuse approved expiry table.
- B4: real remote synthetic create/update/new-request read/delete of phase3-synthetic-smoke-v1 PASS, cleanup verified.
- B5: real Managed restricted widget created, canonical hostname only; random256-bit codes/session secret generated privately. Public sitekey is not a secret; no test widget key used.
-25 focused Node/SQLite tests PASS; frontend/backend/test types PASS;13 static pages built; Pages base-path/assets checks PASS; Worker dry-run22.49KiB/gzip6.37KiB.
-Local synthetic browser UI PASS: login/cookie/reload/CRUD/logout plus4 widths. Initial fixture reused fake challenge after reload, correctly got409; fixture corrected to fresh nonce, no security relaxation.
-Scoped independent backend/proxy review no important issue; recommended expiry/rotation/cross-endpoint replay/audit-rollback regressions added and PASS.
-Stage-only global banner links to Demo and warns against real student data. Anonymous stage writes require synthetic marker. Original Production/default behavior unchanged.
-Artifact scan compared actual private values in memory against all deploy files; no private values found. No secrets included in git or public assets.
-Remote Worker/Pages upload and real browser verification still pending this checkpoint.
