-- Additive pilot governance. Apply remotely only after explicit approval and backup.
CREATE INDEX IF NOT EXISTS feedback_created_at ON feedback(created_at);
CREATE TABLE IF NOT EXISTS pilot_admin_audit (
 id TEXT PRIMARY KEY NOT NULL,
 actor_digest TEXT NOT NULL,
 action TEXT NOT NULL CHECK(action IN ('retention','delete_feedback','review_feedback')),
 target_digest TEXT,
 reason TEXT NOT NULL CHECK(reason IN ('retention','data_subject_request','school_moderation')),
 affected INTEGER NOT NULL CHECK(affected>=0),
 created_at TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS challenge_tombstones (
 id TEXT PRIMARY KEY NOT NULL,
 expires_at INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS challenge_tombstone_expiry ON challenge_tombstones(expires_at);
CREATE TRIGGER IF NOT EXISTS feedback_preserve_replay_guard BEFORE DELETE ON feedback
WHEN substr(OLD.id,1,13)='challenge-v1:'
BEGIN
 INSERT OR REPLACE INTO challenge_tombstones(id,expires_at)
 VALUES(OLD.id, CAST(strftime('%s','now') AS INTEGER)+330);
END;
CREATE TRIGGER IF NOT EXISTS feedback_reject_deleted_challenge BEFORE INSERT ON feedback
WHEN EXISTS(SELECT 1 FROM challenge_tombstones WHERE id=NEW.id AND expires_at>CAST(strftime('%s','now') AS INTEGER))
BEGIN
 SELECT RAISE(IGNORE);
END;
