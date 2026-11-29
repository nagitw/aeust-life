# Discord Integration Test V1 Implementation Plan

**Goal:** Implement the user's V1 specification without performing live Discord operations during development.

**Architecture:** Separate offline configuration/filesystem/consent guards from an opt-in CLI using the existing DiscordGateway and TicketService. A dedicated test application installed only in a dedicated test guild, generated test databases, and separate interactive creation/deletion confirmations isolate production. No .env loading or production startup import.

**Tech stack:** Existing Node 24, TypeScript, discord.js, node:sqlite; no new dependencies.

## Tasks

- [x] Add offline tests for missing/production configuration, CLI modes, confirmation, database provenance, pending-run protection and privacy checks.
- [x] Implement `scripts/integration-support.ts`: configuration, typed safe errors, confirmation validation and fixed per-run files with exclusive creation and link rejection.
- [x] Implement `scripts/integration-test.ts`: default offline dry-run; dedicated-app/guild preflight; real read-only API failure probe using a separate SQLite DB; one real channel creation; initial privacy checks; explicitly injected local restart checkpoint; reopen SQLite and recover the same channel; effective final permissions and duplicate tests.
- [x] Implement explicit resume and separately confirmed deletion of only the recorded, identity-checked test ticket; never release unknown tickets or automatically clean up channels.
- [x] Add npm command, script typechecking, ignored test artifacts and operator documentation. Existing Bot build stays unchanged; Node 24 executes the integration TypeScript directly.
- [x] Run check/build/unit tests and review safety. Do not execute live integration modes.

Validation: check/build passed; 49/49 offline tests passed. The sandbox initially blocked the child-process lock recovery test (spawn EPERM); the approved unsandboxed test rerun passed without Discord network access. Default dry-run refused missing test settings as designed. No live integration operation was performed.

## Review focus

Production configuration contamination; non-TTY/implicit consent; linked or substituted databases; errors after POST but before persistence; interrupted cleanup/resume; inadvertent raw ID/token/error output. Pin these to offline guards and lifecycle tests. Mock tests must be labeled offline; live failures and local fault injection must be reported separately.
