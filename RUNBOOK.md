# Pilot operational runbook

Canonical deployment/rollback instructions: docs/deployment.md. Pi-specific steps: docs/operations/raspberry-pi.md. All production writes/restores/permission changes require approval.

## Incident triage
1. Record UTC/Taipei time, affected route/status and sanitized event category. Never copy student feedback, credentials, full requests or raw upstream errors into issues/AI tools.
2. Distinguish static delivery, Worker binding/origin/challenge errors, D1 quota/storage failures and Bot permissions/lease state. Health endpoint reports process identity only, not DB readiness.
3. Preserve logs/backups within approved access and retention; do not delete DBs to unlock tickets. If compromise suspected, restrict privileged access and rotate affected credentials through the approved operator; record actions without values.
4. School incident owner/contact and notification timelines are PENDING SCHOOL DECISION. Escalate promptly to the designated owner once appointed; no invented legal deadline or compliance assertion.
5. Recover using last reviewed application artifact; retain compatible DB Schema. A restore overwrites state and is a separate approval. Validate in isolation first and measure data loss window.

## Access / moderation
School appoints named maintainers, minimal roles and revocation owner. Cloudflare/GitHub/Discord admin accounts require platform MFA and recovery procedures; actual account settings are unverified. Review access before pilot and whenever members leave. Do not give Bot Administrator or D1 management rights. Website moderation/admin tools are missing; do not expose ad-hoc SQL endpoints to compensate.

## Release
Use reviewed clean checkout and lockfile installs, run checks/tests/builds, record commit/artifact and evidence, stage with synthetic data, obtain acceptance and explicit production approval, then deploy documented versions. Retain previous artifacts and DB recovery point. No push/merge/tag/deploy occurred merely because this runbook exists.
