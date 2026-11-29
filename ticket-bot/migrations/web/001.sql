PRAGMA application_id=1096243028;
PRAGMA user_version=1;
CREATE TABLE web_tickets (
 id TEXT PRIMARY KEY, type TEXT NOT NULL, content TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'received' CHECK(status IN ('received','pending','in_progress','completed','closed')),
 notification TEXT NOT NULL DEFAULT 'pending' CHECK(notification IN ('pending','delivered','blocked')),
 tracking_hash TEXT NOT NULL, request_hash TEXT NOT NULL UNIQUE, payload_hash TEXT NOT NULL,
 created_at INTEGER NOT NULL, revoked_at INTEGER, claimed_guild_id TEXT, claimed_user_id TEXT, channel_id TEXT
);
CREATE TABLE web_outbox (
 ticket_id TEXT PRIMARY KEY REFERENCES web_tickets(id), state TEXT NOT NULL DEFAULT 'pending',
 attempts INTEGER NOT NULL DEFAULT 0, next_attempt_at INTEGER NOT NULL DEFAULT 0,
 lease_owner TEXT, lease_until INTEGER, last_error TEXT, channel_id TEXT, notification_id TEXT
);
CREATE TABLE web_claims (code_hash TEXT PRIMARY KEY, ticket_id TEXT NOT NULL REFERENCES web_tickets(id), expires_at INTEGER NOT NULL, consumed_at INTEGER);
CREATE TABLE web_limits (key TEXT PRIMARY KEY, window_start INTEGER NOT NULL, count INTEGER NOT NULL);
