# Phase V — Staging deployment and acceptance

Updated: 2026-12-02

## PR and CI checkpoint

- PR #1 merged into `release/pilot-1.0`.
- PR head: `e19a5e28be6537153a11456fabf8f392296f2e49`.
- Merge commit: `88d365f428545e8a328fbf95950453574325e1cd`.
- Post-merge CI run `46697868985` completed successfully on the merge commit. The run covered type checks, root tests, Pages builds/checks, browser capture, Bot checks/tests, Worker build, and D1 tests.
- All prior PR review threads are resolved. The pre-merge release CI failure was caused by `ticket-bot` dependencies not being installed before test type-checking; the merged workflow installs them and the post-merge run passes.

## Pre-deployment rollback record

Captured before the Phase V Pages upload. The upload is limited to the existing Pages project. The separate API Worker, D1 schema/data, service bindings, secrets, DNS, and account settings remain unchanged; the existing Pages proxy code is bundled unchanged with the static assets.

| Resource | Pre-deployment value |
|---|---|
| Pages project | `aeust-life-staging` |
| Production branch | `release/pilot-1.0` |
| Current production deployment ID | `8be788d9-174f-4a2d-8483-f9160718ed75` |
| Current source commit | `34aa58f` |
| Immutable deployment URL | `https://8be788d9.aeust-life-staging.pages.dev` |
| Current API Worker version | `363d0479-097a-4dff-b478-38e005cd9ab8` |
| Staging D1 | `aeust-life-staging-db` (`578848a2-c103-4238-b4bd-f0160b8f50e7`) |
| Applied D1 migrations | `0001_feedback.sql`, `0002_pilot_governance.sql` |

Rollback target in Cloudflare Dashboard: [deployment `8be788d9-174f-4a2d-8483-f9160718ed75`](https://dash.cloudflare.com/c4d0a04e873e0f56ddad68241dfae0c0/pages/view/aeust-life-staging/8be788d9-174f-4a2d-8483-f9160718ed75). In the Pages project's **Deployments** list, use **Rollback to this deployment** for that production deployment. Cloudflare's rollback switches the Pages production deployment without changing D1 or the API Worker.

The Pages rollback procedure was checked against [Cloudflare Pages rollbacks](https://developers.cloudflare.com/pages/configuration/rollbacks/). The prior deployment is retained as a rollback target; no rollback has been executed.

## Deployment scope and invariants

- Build from the merged `release/pilot-1.0` commit and deploy the existing `aeust-life-staging` project only.
- Preserve `PUBLIC_DEMO_MODE=true` and the existing staging Turnstile public site key. The key is public configuration; no Worker secret is read or changed.
- Include the existing API-only Pages proxy bundle and `_routes.json` with `/api/*` as the sole function route. Static upload without these files is not an acceptable deployment because it could remove same-origin API routing.
- Do not run a separate `wrangler deploy`, D1 migrations/writes, resource creation, DNS changes, secret updates, or Production operations.
- The pre-deployment live site responded successfully on the homepage and `/api/health`, but still served the old UI without the new theme control. The feedback page had a configured Turnstile key and the staging Demo login form was present.
- The live TLS edge probe succeeded with TLS 1.3, `X25519MLKEM768`, and hostname certificate verification. This only establishes browser-to-Cloudflare-edge TLS.

## Deployment and acceptance results

Deployment status: **PENDING**.

No deployment ID, post-deployment route/browser result, live Turnstile completion, authenticated Demo session, D1 CRUD, rate-limit threshold, CSRF/RBAC matrix, or replay test is claimed until recorded here.
