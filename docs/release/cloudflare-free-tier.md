# Cloudflare Free usage budget

Verified against official documentation on 2026-11-30; actual account plan, resources and usage **NOT VERIFIED**. No paid service enabled.

| Resource | Published Free allowance | Pilot operating budget (proposal, not measured) |
|---|---|---|
| Workers | 100,000 requests/day; 10ms CPU/request | 20,000/day including rejected and health requests; review at 50%, stop new writes before 80% |
| D1 | 5M rows read/day; 100,000 rows written/day; 5GB total storage | 100,000 reads/day; 2,000 writes/day; 500MB across isolated environments |
| Pages | 500 builds/month; one concurrent build; 20,000 files; 25MiB/file | 100 builds/month; current artifact is small; no large uploads |

Sources: [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [Pages limits](https://developers.cloudflare.com/pages/platform/limits/).

D1 accounting includes scanned rows and index writes. Free D1 queries fail at daily limits until midnight UTC (08:00 Taipei); Worker request exhaustion returns platform errors. An application rate limiter cannot prevent all Worker invocations or guarantee a daily/account-wide cost cap. Keep the account on Free; do not automatically upgrade.

Assumption for initial review: 1,000 accepted feedback submissions/day, one INSERT each, plus moderation/retention/index work. Token hashing is local CPU; Siteverify introduces one external subrequest per valid-size nonlocal write. Budget is not throughput or load-test evidence. Existing aggregate and IP limits are eventually consistent platform controls, not exact global counters. Shared campus IP traffic needs staging load validation and coarse IP limits plus per-challenge uniqueness; 5/min applies to local test configuration; the staging/production examples now use coarse60/min source and120/min aggregate limits. Shared-campus behavior remains unverified and must be measured before students use the service.

Operational review: owner checks Worker requests/CPU/errors and D1 rows/storage daily during pilot, records only aggregate metrics, and reviews 429/503 spikes. On sustained abuse: restrict write availability using approved deployment/config changes, retain static access, communicate in UI, investigate without logging student content. No auto-purchase or eviction of data to stay under quota.

Environment separation: local wrangler.jsonc uses zero UUID and loopback origins. Staging must use its own Worker name, database UUID, limiter namespaces, Turnstile widget/secret and exact HTTPS origin. Production example is intentionally undeployable placeholders. Never point staging at production D1; never use testing Turnstile keys in production. Provisioning/deployment still needs explicit approval.

Risks: actual account sharing may consume quotas; expensive scans, retries, polling, abuse and retention/backups consume allowance. Cloudflare dashboard/API observations and real 10ms CPU measurements remain BLOCKED pending account access; local dry-run is insufficient.

Phase II official-document recheck (2026-11-30): Workers Free100,000 requests/day and10ms CPU; D1 Free5M rows read/day,100,000 rows written/day,5GB total; actual account consumption remains inaccessible because Wrangler is unauthenticated. [Turnstile Free](https://developers.cloudflare.com/turnstile/plans/) permits20 widgets/account,10 hostnames/widget and unlimited challenges; proposal adds one isolated staging widget, no paid upgrade. Real account resource availability/plan must be confirmed before approval/execution.
