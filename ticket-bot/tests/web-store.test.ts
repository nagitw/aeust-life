import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { WebStore } from '../src/web-store.ts';
const path = () => join(mkdtempSync(join(tmpdir(), 'web-test-')), 'web.sqlite');
test('reject unrelated SQLite without modifying its bytes', () => {
  const p=path(); const db=new DatabaseSync(p); db.exec('CREATE TABLE tickets(id TEXT)'); db.close();
  const before=readFileSync(p); assert.throws(()=>new WebStore(p)); assert.deepEqual(readFileSync(p),before);
});
test('idempotent atomic submission stores no secrets and revocation prevents replay', () => {
 const s=new WebStore(path()); const input={type:'bug',content:'private feedback',website:'',requestKey:'a'.repeat(43)};
 const first=s.createTicket(input,'secret'); const replay=s.createTicket(input,'secret'); assert.equal(first.id,replay.id); assert.equal(first.token,replay.token);
 assert.equal(s.db.prepare('SELECT count(*) n FROM web_outbox').get()!.n,1);
 assert.throws(()=>s.createTicket({...input,content:'different'},'secret'),/conflict/);
 assert.equal(JSON.stringify(s.db.prepare('SELECT * FROM web_tickets').all()).includes(first.token),false);
 const code=s.issueClaim(first.id,first.token,1000); assert.ok(code);
 assert.equal(s.redeemClaim(code!.code,'guild','user',1001)?.id,first.id);
 assert.equal(s.redeemClaim(code!.code,'guild','other',1001),null);
 s.revoke(first.id); assert.equal(s.authenticate(first.id,first.token),null); assert.throws(()=>s.createTicket(input,'secret'),/revoked/); s.close();
});
