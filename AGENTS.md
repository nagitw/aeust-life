# Repository instructions — AEUST Life

- Preserve the established design in docs/design-system.md and frontend/src/styles/global.css. No independent redesign, duplicate token system or blanket overflow-x:hidden.
- Preserve existing routes/features. Never substitute invented production records or remove failing features to pass checks.
- Work on an isolated branch/worktree; preserve uncommitted user changes before editing. No reset --hard, forced push or unreviewed bulk merge.
- Retain Astro/TypeScript, existing Worker/D1 architecture and Node/SQLite Discord bot unless a documented reason and approval justify a major change.
- Production deployments, production migrations/data writes, permission changes, destructive actions and paid operations require human approval. No paid upgrades.
- Never commit secrets, private environment files, student data, local databases, logs or screenshots containing real users. Never send student personal data to AI services.
- Enforce authorization on the backend. Frontend roles/IDs are untrusted. Do not log tokens, passwords, full sessions, feedback content or raw upstream errors.
- Every behavior change needs traceable targeted verification; functional changes require regression tests. Use existing Node tests/Playwright, not a parallel testing stack.
- Record commands, results and limitations in RELEASE_STATUS.md and docs/release. Distinguish local SQLite, mocked upstream unit tests, local D1 and deployed acceptance.
- Do not claim successful deployment, PQC handshake, legal compliance, ISO certification or release readiness without evidence.
- Keep school ownership, controller/contact, retention and operating responsibility decisions explicitly pending school approval.
