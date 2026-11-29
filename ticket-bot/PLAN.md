# Discord Ticket Bot V0.1

Scope: independent backend process; preserve the existing Astro app and anonymous feedback.

1. Reuse root TypeScript, Node test runner and Node 24 SQLite. Install only discord.js in this independent package.
2. Test and implement transactional ticket reservations, a partial unique active-ticket index, persistent interaction deduplication and per-user cooldowns.
3. Implement a Discord adapter: one configured guild, fresh role/member checks, explicit private-channel overwrites, Guilds intent only, slash replies and destructive close restricted to Developer.
4. Reconcile persisted creating/closing tickets on startup. Never retry uncertain channel creation automatically. Persist metadata-only audit records and prune completed records after the configured retention period.
5. Provide environment template, least-privilege setup/recovery instructions, unit/permission tests; run Bot and existing repo checks/build/tests. No login to Discord, registration, deployment or push during implementation.

Review focus: cross-guild/member/role spoofing; concurrent and duplicate interactions; ambiguous Discord/network errors; restart recovery; mention suppression and least-privilege overwrites.
