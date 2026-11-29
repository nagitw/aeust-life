# Pilot1.0 engineering checkpoint — unreleased

Retains existing campus design and features, fixes measured narrow-screen overflow, unifies semantic light/dark surfaces, adds validated Turnstile and atomic replay rejection without a Schema migration, updates vulnerable dependencies within existing major versions, and preserves safe event-source attribution from the alternate branch.

Includes reproducible local evidence, expanded existing CI, governance/acceptance records, PQC inventory, Free-tier budget and Raspberry Pi service/operations guide. Original dirty checkout and backup remain intact.

Status: **NO-GO / not a release candidate**. See known-issues.md for missing school decisions and remote/device acceptance. No production deployment, permission change, database migration, push, merge or candidate tag was executed.

Rollback: original baseline1bcfa41 plus original .local/pilot-backup-20261130 is retained. Application code can be reviewed/reverted on isolated branch; no production state requires rollback because none was changed. Future deployment rollback remains governed by docs/deployment.md and requires verified artifacts/recovery points and approval for DB restore.

Git code checkpoint:8b100d820cb88725c30b5bc81804d8855610bb56 on release/pilot-1.0. This preserves inherited work plus reviewed integration changes; it is not a candidate release tag. Original100 dirty/untracked files were SHA-256 rechecked against backup and remain unchanged. The unconnected .dorm-v2 fragment remains untracked/preserved and excluded from this checkpoint.
