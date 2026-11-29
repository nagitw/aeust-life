import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../src/store.ts';

test('one active ticket per guild/user, persistent interaction claims and cooldown', () => {
  const db = new Store(':memory:', 60_000);
  try {
    assert.equal(db.claim('interaction', 'user', 'open', 100), true);
    assert.equal(db.claim('interaction', 'user', 'open', 100), false);
    const ticket = db.reserve('guild', 'user', 100);
    assert.equal(db.reserve('guild', 'user', 101).id, ticket.id);
    db.open(ticket.id, 'channel');
    db.closing(ticket.id);
    assert.equal(db.reserve('guild', 'user', 102).id, ticket.id);
    db.closed(ticket.id, 103);
    assert.throws(() => db.reserve('guild', 'user', 104), /cooldown/);
    assert.notEqual(db.reserve('guild', 'user', 60_101).id, ticket.id);
  } finally { db.close(); }
});
test('two database connections and restart preserve active locks and claims', () => {
  const dir = mkdtempSync(join(tmpdir(), 'aeust-ticket-'));
  const path = join(dir, 'tickets.sqlite');
  let first = new Store(path, 60_000);
  const second = new Store(path, 60_000);
  try {
    const ticket = first.reserve('guild', 'user', 100);
    assert.equal(second.reserve('guild', 'user', 100).id, ticket.id);
    first.claim('interaction', 'user', 'open', 100);
    first.close();
    first = new Store(path, 60_000);
    assert.equal(first.active('guild', 'user')?.id, ticket.id);
    assert.equal(first.claim('interaction', 'user', 'open', 101), false);
    assert.equal(first.active('other-guild', 'user'), undefined);
  } finally { first.close(); second.close(); rmSync(dir, { recursive: true }); }
});

test('burst limit is persistent and duplicate delivery does not consume another slot', () => {
  const db = new Store(':memory:', 60_000);
  try {
    for (let i = 0; i < 5; i++) assert.equal(db.claim(String(i), 'user', 'open', 100), true);
    assert.equal(db.claim('0', 'user', 'open', 100), false);
    assert.throws(() => db.claim('6', 'user', 'open', 101), /rate_limited/);
    assert.equal(db.claim('6', 'user', 'open', 10_101), true);
    assert.equal(db.claim('7', 'another', 'open', 101), true);
  } finally { db.close(); }
});
test('single runtime lease excludes another process until expiry', () => {
  const db = new Store(':memory:', 60_000);
  try {
    assert.equal(db.lease('first', 100), true);
    assert.equal(db.lease('second', 101), false);
    assert.equal(db.lease('first', 200), true);
    assert.equal(db.lease('second', 30_201), true);
    assert.equal(db.lease('first', 30_202), false);
  } finally { db.close(); }
});
test('retention removes old completed metadata but preserves unresolved tickets', () => {
  const db = new Store(':memory:', 60_000);
  try {
    const old = db.reserve('guild', 'old', 100);
    db.closed(old.id, 200);
    const pending = db.reserve('guild', 'pending', 100);
    db.claim('old-interaction', 'old', 'open', 100);
    db.prune(1, 2 * 86_400_000);
    assert.equal(db.db.prepare('SELECT count(*) AS n FROM tickets').get()?.n, 1);
    assert.equal(db.active('guild', 'pending')?.id, pending.id);
    assert.equal(db.db.prepare('SELECT count(*) AS n FROM audit').get()?.n, 0);
    assert.equal(db.db.prepare('SELECT count(*) AS n FROM interactions').get()?.n, 0);
  } finally { db.close(); }
});
