# Anonymous web tickets implementation plan

Spec: user's website feedback → durable ticket → Discord notification → authenticated one-time claim request. No production operations, no commits/push; preserve all dirty work and old Bot commands.

Architecture: isolated new SQLite database with explicit application identity and SQL migration, used by independent Node API and opt-in extension to existing Bot. Web tickets do not enter legacy tickets schema. API commits ticket and outbox atomically before returning success. Bot reconciles channel UUID markers and notification identity before retries; ambiguous remote side effects stay blocked instead of blind recreation/re-ping. Persistent queue uses transactions/leases/backoff. Private content only in restricted channel, internal notifications include number only and exactly configured role mention.

Security: deterministic HMAC tracking token from 256-bit client request nonce permits idempotent retries without plaintext token storage. DB stores token and nonce hashes; keys stay outside DB. Private URL uses fragment; tracker sends Authorization bearer header, not query. CSRF session cookie + bound token, strict Origin/JSON/custom header, body limits, persistent per-source and aggregate limits. No raw exception/request/body logging. Track response exposes status, not original feedback. Expiring one-time claim code issued to token holder then redeemed by authenticated Discord interaction; competing claims atomic. Developer-only separate status/revoke commands.

HTTP contract (all /api/web endpoints POST JSON, credentials same-origin, X-Requested-With: AEUST-Life, exact configured Origin):
- /session {} → {csrfToken}; cookie bound token required as X-CSRF-Token below.
- /feedback {type,content,website,requestKey} → 201 {ok:true,id,trackingUrl,discordUrl,status,notification}; same requestKey + same payload returns same receipt; mismatched replay 409. Initial status received, notification pending.
- /track {id} + Authorization Bearer token → {ok:true,id,status,notification,claimed}.
- /claim-code {id} + bearer → {ok:true,code,expiresAt}; creates short-lived single-use secret (DB hash only).
- /revoke {id} + bearer → {ok:true}; revokes tracking and unused codes. No content/read listing endpoints.

Tasks (subagent-driven-development, isolated file ownership):
1. API/store/migration/config + tests in ticket-bot/src/web-*.ts (store/api/server/config) and dedicated tests. Must reject nonempty unrelated/legacy databases before mutation.
2. Bot adapter/outbox/commands, opt-in main/register hooks + tests. Coordinate exact store interface with task 1. Keep old commands untouched semantically.
3. Root agent: restore feedback UI in selfhosted mode, separate submit flow, private track route and secure metadata, browser/artifact checks, Docker/Caddy examples/runbook.
4. Full checks/test/build and mock failure/duplicate/claims/privacy tests; independent security review; document genuine execution evidence and manual gaps.

Ruling: no OAuth needed for first version; authenticated Discord slash interaction + bearer-generated one-time secret meets identity binding without storing OAuth credentials. Losing a revoked tracking secret has no anonymous account recovery; state this explicitly. Docker example uses new named web DB volume; it never mounts/overwrites production Ticket SQLite. HTTP LAN only for synthetic testing; public deployment requires HTTPS before bearer/claim use.
