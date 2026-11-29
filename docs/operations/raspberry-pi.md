# Raspberry Pi deployment and recovery

Actual deployment: **BLOCKED**. No device, Debian/ARM64 execution, Discord test guild, Tailscale policy or live Token was accessed. Unit tests do not establish on-device service operation.

Preserve existing Node 24.13+ (<25), discord.js and SQLite implementation. No Python rewrite. The systemd template in ticket-bot/deploy/aeust-ticket.service is provided for review; systemd-analyze and real restart/health acceptance remain pending.

## Reproducible preparation (dedicated test device first)
1. Confirm `uname -m` is aarch64 and Debian has a supported Node 24 runtime at /usr/bin/node. Record `node --version`, `npm --version`, commit and OS version. Do not pipe unreviewed installers into a root shell.
2. In a clean checkout of the reviewed commit, run `npm ci --ignore-scripts`, `npm ci --prefix ticket-bot --ignore-scripts`, `npm --prefix ticket-bot run check`, `npm --prefix ticket-bot test`, `npm --prefix ticket-bot run build`.
3. With operator approval, create dedicated system account/group aeust-ticket, root-owned /opt/aeust-life source/artifacts, /etc/aeust-life mode 0750 and /var/lib/aeust-life mode 0700 owned by aeust-ticket. Bot account must not modify deployed source.
4. Operator supplies /etc/aeust-life/ticket-bot.env mode 0600 root-owned using ticket-bot/.env.example as a key-name reference. Never copy development DBs, student data or secrets into the repo. Service account gets DB path from the service unit; ensure environment file does not override it with a different path.
5. Review/install the systemd template. `systemd-analyze verify /etc/systemd/system/aeust-ticket.service` must PASS. Enable/start only after Discord test-guild permissions are approved. No D1 credentials are required by this service.
6. Register commands only in the approved test guild, then verify /setup, open ticket, /reply, /close and /recover using independent Student A/B and Developer accounts. /close deletes the channel: use synthetic test tickets only.

## Health / restart / shutdown
- `systemctl is-active aeust-ticket` establishes process state only. Confirm sanitized `Ticket Bot ready` entry and controlled test-guild interaction for service health.
- Inspect `journalctl -u aeust-ticket` without copying secrets or student content. Configure host journald rotation/retention under school policy; do not change global logging settings without operator approval.
- Restart delay is 35 seconds because existing DB lease survives shutdown for 30 seconds. Test SIGTERM, crash and offline restart. Current SIGTERM path exits immediately; in-flight Discord calls may be ambiguous. The persisted reservations and /recover are the recovery mechanism, not proof that calls drain gracefully.
- Alert owner on failed service or repeated restarts via existing approved monitoring; no paid monitoring introduced.

## Backup / restore exercise
Use an isolated synthetic DB first. Stop service and confirm inactive, then use SQLite `.backup` into a new private timestamped path. Do not use plain live-file copy; WAL/SHM may contain required state. Verify backup `PRAGMA integrity_check`, store access-restricted backup with approved retention. Restore to a new test directory; check lease expiry and one-ticket/interaction claims before any test-guild connection. Never run original and restored Bot instances concurrently. Record RPO/RTO measurements; none measured yet.

Production restore or overwriting any DB needs separate approval. No destructive automated restore script is provided. Preserving database state cannot restore Discord messages deleted by /close.

## Network and access
Bot makes outbound Discord TLS connections; expose no inbound management port. Maintain through approved Tailscale access only; no public SSH/SQLite/admin endpoint. Grant only required guild/role/channel permissions from ticket-bot/README.md, never Administrator. Discord Administrator/guild owner platform bypass remains a governance boundary.

Website integration is not active in main.ts. Existing optional WebStore/WebDiscordGateway files are partial components, not a deployed HTTPS API. Do not grant Bot full D1 management access. Any future bridge needs scoped API authentication, timestamps/nonces, idempotency and audit review.

## Local synthetic recovery evidence
`node --test tests/backup.test.ts` now passes2/2: SQLite backup API restores feedback content/integrity and primary-key replay uniqueness into a fresh file, and restores Bot active reservation/interaction claim/30s lease invariants. Both use generated synthetic databases and never connect to Discord. This does not verify Debian/ARM64, a production volume, D1 Time Travel or measured RPO/RTO.

## Phase II deployment helpers
See ticket-bot/deploy/install-pi.sh and rollback-pi.sh. Both default to --plan and require exact reviewed commit(s); neither starts/registers Bot automatically. Build/install dependencies on the target ARM64 environment first. Installer uses /usr/bin/node, root-owned versioned releases and /opt/aeust-life/current; it refuses existing service/current/secrets instead of overwriting. Apply requires separate explicit operator approval. Rollback requires confirmed inactive/dead/no job, a verified backup and operator-controlled maintenance window; switches code only, retains DB/secrets, then waits for approved restart.

`node ticket-bot/deploy/backup-sqlite.mjs SOURCE NEW_DEST` uses native SQLite online backup, exclusive0600 destination and integrity check; refuses existing output. Use an operator-controlled private directory; failed private outputs are not automatically deleted. CLI WAL/no-overwrite test passes locally; POSIX permissions need Linux acceptance. `health-check.mjs` reports process/lease only and explicitly does not claim Discord roundtrip health. Optional namespaced journald example proposes7-day/64MiB limits for review; it is not a school retention decision or an applied global change.
