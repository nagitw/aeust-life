# Phase III — Cloudflare Staging activation approval packet

Status: **B1–B8 APPROVED by Phase III Execution Approval; historical inventory below, actual execution evidence in phase-3-execution.md.**
Starting branch release/pilot-1.0, HEAD386306a, engineering checkpoint cd17dcd.
Working root: C:/Users/0ping/.codex/worktrees/e115/aeust-life. Original Desktop checkout remains audit/production-readiness;100 original file hashes rechecked unchanged.

## Observed account and resources
Wrangler4.169.1 OAuth works from the isolated worktree. Approved inventory account ID: `c4d0a04e873e0f56ddad68241dfae0c0`. Credential values were not printed, committed or saved in reports; API inventory used GET only. Scope availability is not permission to change resources before approval.

| Resource | Observed result |
|---|---|
| D1 |0 databases; API and Wrangler list agree |
| Pages |0 projects, confirmed by Wrangler pages project list --json |
| Workers |0 scripts |
| Turnstile |0 widgets |
| DNS zones |0 zones |
| Account subscriptions |API returned no plans; no billing change performed |
| Worker settings |default_usage_model=standard; this alone does not establish a paid plan |

First custom Pages API pagination query returned400/code8000024; CLI fallback succeeded and returned[]. This error was retained in ignored inventory evidence rather than counted as success. Filtered inventory is .local/phase3/cloudflare-inventory.json; no token or secret values included.

No database content was read/written, no project/Worker/widget created, no secret uploaded, no DNS/permission/billing setting changed, and no deployment started.

## Existing architecture / minimal connection change
Astro7.4.13 uses output static, base /aeust-life and existing build:pages artifact. There is no Cloudflare SSR adapter, and none is needed for the existing static site. Current frontend sends same-origin /api/feedback. backend/src/index.ts is the existing Worker with D1, precise Origin checks, Turnstile and two rate-limit bindings. Migrations0001_feedback.sql and0002_pilot_governance.sql are already locally verified.

The prior staging example assumes a zone/custom-domain /api/* route, but this account has no zone. Wrangler4.169.1 Pages validator supports services and d1_databases, **not ratelimits**. Putting the current API directly in Pages would remove or replace a verified security binding; creating a zone/domain solely for staging is unnecessary.

Recommended topology preserves the existing API service:

```text
Browser -> https://aeust-life-staging.pages.dev/aeust-life/* -> Pages static assets
Browser -> same-origin /api/* -> thin Pages Function -> API service binding
                                                     -> existing aeust-life-staging-api
                                                        -> DB: aeust-life-staging-db
                                                        -> Siteverify
```

Only /api/* invokes the Pages Function; static assets bypass it. Worker workers_dev=false and no public/custom-domain routes; Pages receives only the API service binding, not DB administration or secrets. New adapter must preserve request URL, Origin, body and trusted Cloudflare headers, and fail closed if binding/upstream fails. It is transport glue, not another feature/API rewrite. Reuse existing layout, CSS, forms and data; no third UI.

References: [Pages bindings](https://developers.cloudflare.com/pages/functions/bindings/), [Pages Wrangler configuration](https://developers.cloudflare.com/pages/functions/wrangler-configuration/). Local Wrangler validator inspection independently confirmed supported fields. API-only _routes.json and proxy behavior need targeted tests before deployment.

## Proposed names / target URL
- D1: **aeust-life-staging-db** (supersedes previous unused aeust-life-feedback-staging name).
- Pages: **aeust-life-staging**; production_branch of this independent STAGING project is release/pilot-1.0. Cloudflare's environment label production here never refers to the school production environment.
- Existing API code deployed as **aeust-life-staging-api** (supersedes previous unused aeust-life-api-staging name).
- Turnstile widget: **aeust-life-staging**, Managed, hostname restricted to aeust-life-staging.pages.dev, feedback action checked server-side.
- Proposed canonical URL: **https://aeust-life-staging.pages.dev/aeust-life/**. This is NOT an existing deployed URL and name availability is not guaranteed. On conflict, stop and request a replacement; do not change names/targets silently.

Local nondeployable drafts prepared in ignored .local/phase3/{worker,pages}/wrangler.jsonc and turnstile-create.json. Worker draft still contains PENDING_APPROVED_D1_UUID. Existing tracked configs/checker still use old names; reconcile and test both naming/transport assumptions locally before actual deployment. Drafts are not ready-to-run deployment commands.

## B1–B8: requested external approval scope

| Step | Exact operation / resources | Impact and gate |
|---|---|---|
| B1 |Create D1 aeust-life-staging-db in the account above |One new Free DB; record generated UUID, no existing database to overwrite |
| B2 |Resolve DB binding and create independent Pages project aeust-life-staging; prepare thin same-origin service proxy and reserve existing API Worker name aeust-life-staging-api |One Pages project; Worker deployment remains gated until B6; no zone, DNS, custom domain or public workers.dev needed; proxy tested locally first |
| B3 |Apply reviewed migrations0001/0002 only to the newly created staging DB |Adds feedback/index/audit/tombstone schema; uses D1 migration tracking. Any further Demo-session schema must be concretely reviewed/tested before remote application |
| B4 |Insert/update/read named [DEMO-SYNTHETIC] fixtures and verify from a new connection; delete only named synthetic test records |Staging CRUD/persistence only; never real students, production IDs or public feedback-read endpoint. Destructive rollback is confined to a separately approved disposable clone; no DROP on the active staging database |
| B5 |Create Managed Turnstile widget aeust-life-staging; prepare private secret material for only the staging Worker, upload immediately after private Worker creation in B6 |One Free widget, one allowed hostname; public sitekey at frontend build, secrets passed privately without logs/command-line values. No SSO/provider selection or role/account permission changes |
| B6 |After migrations/data/local tests, deploy private Worker, upload prepared secrets, then deploy Pages assets + minimal /api proxy with API service binding |Makes independent staging public. Local proxy/API/cookie/auth tests must pass first. Do not publish unprotected management routes, mock persistence or fake login |
| B7 |Run real browser challenge/API/D1 tests, controlled staging-only rate/failure tests and targeted mobile/desktop checks |Valid/invalid/missing/expired/replay/concurrent replay,429+Retry-After, shared-source behavior; no quota-exhaustion test. Fault injection must be reversible/staging-only and clearly labelled. Only synthetic payloads and disposable tickets/data |
| B8 |Read real TLS/PQC negotiation and aggregate Cloudflare usage; save sanitized evidence and release decisions |OpenSSL version/command/group/cert verification + live URL, headers, API statuses, D1 persistence and aggregate request/CPU/rows/storage. No paid monitoring/upgrade, no claim that Edge PQC covers origin/D1/Discord |

No old approval is assumed. Approval requested for the named Free resources and operations above, including local transport preparation; Production, main push, billing changes, external messaging, school identity selection, Raspberry Pi deployment and general database deletion are excluded.

### Operator commands after approval (from isolated repository root)
These are exact targets, with placeholders allowed ONLY for UUID/sitekey generated by approved creation. Do not execute before approval.

```powershell
node backend/tooling/node_modules/wrangler/bin/wrangler.js d1 create aeust-life-staging-db
node backend/tooling/node_modules/wrangler/bin/wrangler.js pages project create aeust-life-staging --production-branch release/pilot-1.0
node backend/tooling/node_modules/wrangler/bin/wrangler.js d1 migrations apply aeust-life-staging-db --remote --config .local/phase3/worker/wrangler.jsonc
node backend/tooling/node_modules/wrangler/bin/wrangler.js deploy --config .local/phase3/worker/wrangler.jsonc
node backend/tooling/node_modules/wrangler/bin/wrangler.js secret put TURNSTILE_SECRET_KEY --config .local/phase3/worker/wrangler.jsonc
node backend/tooling/node_modules/wrangler/bin/wrangler.js d1 execute aeust-life-staging-db --remote --config .local/phase3/worker/wrangler.jsonc --file database/staging/crud-smoke.sql
node backend/tooling/node_modules/wrangler/bin/wrangler.js pages deploy public --cwd .local/phase3/pages --project-name aeust-life-staging --branch release/pilot-1.0
```

Turnstile creation: `POST /client/v4/accounts/c4d0a04e873e0f56ddad68241dfae0c0/challenges/widgets` with only `{name:"aeust-life-staging",domains:["aeust-life-staging.pages.dev"],mode:"managed"}`. Capture returned secret privately/in memory; never print the response wholesale. Secret upload may update Worker version. If any command offers a paid upgrade, another account/target or overwrite, stop.

Before B6, stage-specific artifact directory must contain current Pages static output, _worker.js proxy, API-only _routes.json and source-of-truth Pages config. No modification to original Desktop checkout. B4 writes/deletes require fixture IDs and exact SQL verification; no generic DELETE or production migration is authorized by this packet.

## Public Demo authentication remains an engineering gate
Existing scripts/demo-auth.ts uses Node scrypt/in-memory sessions and only demo-local mode. There are no public Demo login routes; copying this class into Workers or switching on a compatibility flag does not establish working, Free-CPU-safe distributed authentication.

User has requested isolated public Demo login; staging activation must include a Worker-compatible adapter with independent synthetic accounts, server-owned roles, bounded login attempts, expiring/revocable sessions, Secure/HttpOnly/SameSite cookies and Origin/CSRF checks. Credentials must not appear in logs/source/chat. Any necessary staged-only session migration needs a concrete schema/tests before application. This is not formal school SSO or approval to choose a provider.

If the adapter or its security tests are not ready, B6/B7 must remain gated and Demo must remain NO-GO. No resource creation success is a substitute for a successful public login, authorization and session-revocation test.

## Current Free limits / budget
Official docs rechecked2026-11-30:
- [Workers Free](https://developers.cloudflare.com/workers/platform/limits/):100,000 requests/day,10ms CPU/request,128MB memory. No Paid plan enabled.
- [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) and [limits](https://developers.cloudflare.com/d1/platform/limits/):10 databases,500MB per database,5GB total;5M rows read/day and100,000 written/day;7-day Time Travel. Proposed active resources add one DB; disposable rollback clone would consume a second slot and needs explicit scope confirmation.
- [Pages](https://developers.cloudflare.com/pages/platform/limits/):500 builds/month,one concurrent build,20,000 files/site,25MiB/file. Local Direct Upload preparation is not a measured Git-build count.
- [Turnstile Free](https://developers.cloudflare.com/turnstile/plans/):20 widgets/account,10 hostnames/widget,unlimited challenges. Proposed widget uses one slot/hostname.

No active subscriptions were returned. This does not by itself measure daily historical usage or authorize any billing operation. Before writes/deployment recheck account Free status; stop on any upgrade/payment requirement. Budget remains conservative20k API ingress/day,100k D1 reads/day,2k D1 writes/day,100 builds/month and500MB aggregate staging data, with headroom for index/audit/tombstone writes and service-chain overhead. Actual usage, CPU and quota headroom are UNMEASURED until live metrics are queried; zero current resources is not proof of zero historical usage. Retention stays disabled until approved policy; use synthetic-only data meanwhile.

## Deliverable status before approval
| Requested deliverable | State |
|---|---|
| Real Staging URL |NOT CREATED; proposed URL above |
| D1/migrations |No remote resource or migration; local prior evidence retained |
| API/Turnstile |No new live results; prior local results not relabelled |
| Real Cloudflare PQC |UNVERIFIED, not replaced by local lab |
| Account usage |Inventory counts verified; actual usage/CPU not yet measured |
| Demo |NO-GO pending deployment/auth/live acceptance |
| Production |NO-GO; outside this approval scope |
| Git |Starting checkpoint386306a; inventory document checkpoint recorded separately |
