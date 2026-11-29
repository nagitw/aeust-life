import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyChallenge } from '../backend/src/turnstile.ts';
import worker from '../backend/src/index.ts';
import { openLocalDatabase, localLimiter } from '../scripts/sqlite-adapter.ts';
import type { Env } from '../backend/src/types.ts';
const now = Date.now();
const valid = { success: true, hostname: 'demo.example', action: 'feedback', challenge_ts: new Date(now).toISOString() };
const request = (token = 'synthetic-unit-challenge') => new Request('https://demo.example/api/feedback', { method: 'POST', headers: { Origin: 'https://demo.example', 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.1', 'X-Turnstile-Token': token }, body: JSON.stringify({ type: 'idea', content: '這是隔離測試的示範內容。', website: '' }) });
function setup() {
  const local = openLocalDatabase();
  const env: Env = { DB: local.db, ENVIRONMENT: 'production', ALLOWED_ORIGINS: 'https://demo.example', TURNSTILE_SECRET_KEY: 'synthetic-unit-secret', TURNSTILE_HOSTNAME: 'demo.example', FEEDBACK_LIMITER: localLimiter(100), GLOBAL_LIMITER: localLimiter(200) };
  return { ...local, env };
}
test('challenge validates action, hostname, age, success and bounds; upstream errors fail closed', async () => {
  const { env, sqlite } = setup();
  try {
    const verify = (body: unknown) => verifyChallenge(request(), env, async () => Response.json(body), now);
    const ok = await verify(valid); assert.equal(ok.ok, true);
    if (ok.ok) assert.match(ok.fingerprint, /^[a-f0-9]{64}$/);
    for (const body of [{ ...valid, success: false }, { ...valid, action: 'login' }, { ...valid, hostname: 'evil.example' }, { ...valid, challenge_ts: new Date(now - 300001).toISOString() }, { ...valid, challenge_ts: new Date(now + 30001).toISOString() }, { ...valid, challenge_ts: 'invalid' }]) assert.deepEqual(await verify(body), { ok: false, status: 403 });
    for (const token of ['', 'x'.repeat(2049)]) assert.equal((await verifyChallenge(request(token), env, async () => { throw new Error('must not fetch'); }, now)).ok, false);
    assert.deepEqual(await verifyChallenge(request(), env, async () => { throw new Error('synthetic network error'); }, now), { ok: false, status: 503 });
    assert.deepEqual(await verifyChallenge(request(), env, async () => new Response('upstream', { status: 503 }), now), { ok: false, status: 503 });
    assert.equal((await verifyChallenge(request(), { ...env, ENVIRONMENT: 'local', TURNSTILE_SECRET_KEY: '' }, async () => { throw new Error('no bypass'); }, now)).ok, false);
  } finally { sqlite.close(); }
});
test('production replay remains one real database row even when Siteverify accepts both requests', async t => {
  const { env, sqlite } = setup();
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ...valid, challenge_ts: new Date().toISOString() }));
  try {
    const responses = await Promise.all([worker.fetch(request(), env), worker.fetch(request(), env)]);
    assert.deepEqual(responses.map(r => r.status).sort(), [201, 409]);
    assert.equal(sqlite.prepare('SELECT count(*) AS n FROM feedback').get()?.n, 1);
    const row = sqlite.prepare('SELECT * FROM feedback').get()!;
    assert.equal(JSON.stringify(row).includes('synthetic-unit-challenge'), false);
    assert.match(String(row.id), /^challenge-v1:[a-f0-9]{64}$/);
  } finally { t.mock.restoreAll(); sqlite.close(); }
});

test('synthetic staging clients sharing an IP can submit distinct challenges and receive explicit429 at coarse cap',async t=>{
 const {env,sqlite}=setup();env.ENVIRONMENT='staging';env.FEEDBACK_LIMITER=localLimiter(2);env.GLOBAL_LIMITER=localLimiter(100);
 t.mock.method(globalThis,'fetch',async()=>Response.json({...valid,challenge_ts:new Date().toISOString()}));
 try{
  const responses=await Promise.all([worker.fetch(request('synthetic-student-A'),env),worker.fetch(request('synthetic-student-B'),env)]);
  assert.deepEqual(responses.map(r=>r.status),[201,201]);assert.equal(sqlite.prepare('SELECT count(*) AS n FROM feedback').get()!.n,2);
  const limited=await worker.fetch(request('synthetic-student-C'),env);assert.equal(limited.status,429);assert.equal(limited.headers.get('Retry-After'),'60');
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM feedback').get()!.n,2);
 }finally{t.mock.restoreAll();sqlite.close();}
});
