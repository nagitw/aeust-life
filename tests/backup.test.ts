import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync, backup } from 'node:sqlite';
import { openLocalDatabase } from '../scripts/sqlite-adapter.ts';
import { Store } from '../ticket-bot/src/store.ts';

test('synthetic feedback backup restores integrity, content and challenge uniqueness in a new file', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'aeust-feedback-restore-'));
  const { sqlite, db } = openLocalDatabase(join(directory, 'source.sqlite'));
  const id = 'challenge-v1:' + 'a'.repeat(64);
  await db.prepare('INSERT INTO feedback(id,type,content) VALUES(?,?,?)').bind(id, 'idea', '這是隔離備份還原測試的示範內容。').run();
  const destination = join(directory, 'restored.sqlite');
  await backup(sqlite, destination);
  const restored = new DatabaseSync(destination);
  try {
    assert.equal(restored.prepare('PRAGMA integrity_check').get()?.integrity_check, 'ok');
    assert.deepEqual(restored.prepare('SELECT * FROM feedback').all(), sqlite.prepare('SELECT * FROM feedback').all());
    assert.throws(() => restored.prepare('INSERT INTO feedback(id,type,content) VALUES(?,?,?)').run(id, 'idea', '不應重複插入的示範測試內容。'));
  } finally { restored.close(); sqlite.close(); }
});

test('synthetic Bot restore preserves active ticket, duplicate claim and restart lease', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'aeust-bot-restore-'));
  const source = new Store(join(directory, 'source.sqlite'), 60000);
  const now = Date.now();
  const ticket = source.reserve('test-guild', 'test-student', now);
  assert.equal(source.claim('test-interaction', 'test-student', 'open', now), true);
  assert.equal(source.lease('original-instance', now), true);
  const destination = join(directory, 'restored.sqlite');
  await backup(source.db, destination);
  // Never connect either instance to Discord. Close original before restoring.
  source.close();
  const restored = new Store(destination, 60000);
  try {
    assert.equal(restored.db.prepare('PRAGMA integrity_check').get()?.integrity_check, 'ok');
    assert.equal(restored.active('test-guild', 'test-student')?.id, ticket.id);
    assert.equal(restored.reserve('test-guild', 'test-student', now).fresh, false);
    assert.equal(restored.claim('test-interaction', 'test-student', 'open', now), false);
    assert.equal(restored.lease('restored-instance', now + 1000), false);
    assert.equal(restored.lease('restored-instance', now + 31000), true);
  } finally { restored.close(); }
});
