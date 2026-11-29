-- ISOLATED STAGING REHEARSAL ONLY, before audit/tombstone data exist.
-- Production rollback should retain audit/replay metadata and roll application code forward.
DROP TRIGGER IF EXISTS feedback_reject_deleted_challenge;
DROP TRIGGER IF EXISTS feedback_preserve_replay_guard;
DROP INDEX IF EXISTS feedback_created_at;
DROP TABLE IF EXISTS challenge_tombstones;
DROP TABLE IF EXISTS pilot_admin_audit;
