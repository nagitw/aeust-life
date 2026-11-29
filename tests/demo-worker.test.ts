import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import worker from '../backend/src/index.ts';
import { openLocalDatabase,localLimiter } from '../scripts/sqlite-adapter.ts';
import type { Env } from '../backend/src/types.ts';
const origin='https://aeust-life-staging.pages.dev';
const codes={'demo-student-a':'a'.repeat(43),'demo-student-b':'b'.repeat(43),'demo-admin':'c'.repeat(43)};
const hashes=JSON.stringify(Object.fromEntries(Object.entries(codes).map(([u,c])=>[u,createHash('sha256').update(c).digest('hex')])));
function setup(){const local=openLocalDatabase();const env:Env={DB:local.db,ENVIRONMENT:'staging',ALLOWED_ORIGINS:origin,TURNSTILE_HOSTNAME:'aeust-life-staging.pages.dev',TURNSTILE_SECRET_KEY:'synthetic-siteverify-secret',FEEDBACK_LIMITER:localLimiter(100),GLOBAL_LIMITER:localLimiter(1000),DEMO_ENABLED:'true',DEMO_LOGIN_HASHES:hashes,DEMO_SESSION_SECRET:'d'.repeat(64),DEMO_LOGIN_LIMITER:localLimiter(50)};return {...local,env};}
let serial=0;
function req(path:string,method='GET',body?:unknown,headers:Record<string,string>={}){return new Request(origin+path,{method,headers:{Origin:origin,'CF-Connecting-IP':'192.0.2.10','Content-Type':'application/json',...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});}
function siteverify(t:import('node:test').TestContext){t.mock.method(globalThis,'fetch',async(_url:RequestInfo | URL,options?:RequestInit)=>{const input=JSON.parse(String(options?.body));return Response.json({success:!input.response.startsWith('invalid'),hostname:'aeust-life-staging.pages.dev',action:input.response.startsWith('login')?'demo-login':'feedback',challenge_ts:new Date().toISOString()});});}
async function login(env:Env,user:keyof typeof codes){const response=await worker.fetch(req('/api/demo/login','POST',{username:user,code:codes[user]},{'X-Turnstile-Token':'login-'+(++serial)}),env);assert.equal(response.status,200);const cookie=response.headers.get('Set-Cookie')!.split(';')[0]!;assert.match(response.headers.get('Set-Cookie')!,/Secure; HttpOnly; SameSite=Strict/);const session=await worker.fetch(req('/api/demo/session','GET',undefined,{Cookie:cookie}),env);const data=await session.json() as {csrf:string;role:string};return {cookie,csrf:data.csrf,role:data.role};}
const input={type:'idea',content:'[DEMO-SYNTHETIC] 隔離的校方展示資料。'};
test('Demo endpoints fail closed outside staging and without configured secret/binding',async()=>{const s=setup();try{assert.equal((await worker.fetch(req('/api/demo/session'),{...s.env,ENVIRONMENT:'production'})).status,404);assert.equal((await worker.fetch(req('/api/demo/login','POST',{username:'demo-admin',code:codes['demo-admin']}),{...s.env,DEMO_SESSION_SECRET:''})).status,503);}finally{s.sqlite.close();}});
test('real session cookie, CSRF, ownership, role checks, challenge replay and logout remain enforced behind proxy',async t=>{siteverify(t);const s=setup();try{
 const a=await login(s.env,'demo-student-a'),b=await login(s.env,'demo-student-b'),admin=await login(s.env,'demo-admin');
 assert.equal((await worker.fetch(req('/api/demo/records','POST',input,{Cookie:a.cookie}),s.env)).status,403);
 const headers={Cookie:a.cookie,'X-Demo-CSRF':a.csrf,'X-Turnstile-Token':'write-'+(++serial)};
 const created=await worker.fetch(req('/api/demo/records','POST',input,headers),s.env);assert.equal(created.status,201);const {id}=await created.json() as {id:string};
 assert.equal((await worker.fetch(req('/api/demo/records','POST',input,headers),s.env)).status,409);
 assert.equal((await worker.fetch(req('/api/demo/records/'+encodeURIComponent(id),'PATCH',input,{Cookie:b.cookie,'X-Demo-CSRF':b.csrf,'X-Turnstile-Token':'write-'+(++serial)}),s.env)).status,404);
 assert.equal((await worker.fetch(req('/api/demo/admin/audit','GET',undefined,{Cookie:a.cookie}),s.env)).status,403);
 const updated=await worker.fetch(req('/api/demo/records/'+encodeURIComponent(id),'PATCH',{...input,content:'[DEMO-SYNTHETIC] 已更新的展示資料。'},{Cookie:a.cookie,'X-Demo-CSRF':a.csrf,'X-Turnstile-Token':'write-'+(++serial)}),s.env);assert.equal(updated.status,200);
 const removed=await worker.fetch(req('/api/demo/records/'+encodeURIComponent(id),'DELETE',undefined,{Cookie:admin.cookie,'X-Demo-CSRF':admin.csrf,'X-Turnstile-Token':'write-'+(++serial)}),s.env);assert.equal(removed.status,200);
 assert.equal(s.sqlite.prepare('SELECT count(*) AS n FROM feedback').get()!.n,0);
 assert.equal((await worker.fetch(req('/api/demo/logout','POST',{}, {Cookie:a.cookie,'X-Demo-CSRF':a.csrf}),s.env)).status,200);
 assert.equal((await worker.fetch(req('/api/demo/session','GET',undefined,{Cookie:a.cookie}),s.env)).status,401);
}finally{t.mock.restoreAll();s.sqlite.close();}});
test('login never accepts public bypasses, unknown roles, missing challenge or hostile origins',async t=>{siteverify(t);const s=setup();try{
 assert.equal((await worker.fetch(req('/api/demo/login','POST',{username:'demo-admin',code:'wrong'}),s.env)).status,401);
 assert.equal((await worker.fetch(req('/api/demo/login','POST',{username:'demo-admin',code:codes['demo-admin'],role:'admin'}),s.env)).status,400);
 assert.equal((await worker.fetch(req('/api/demo/login','POST',{username:'demo-admin',code:codes['demo-admin']}),s.env)).status,403);
 assert.equal((await worker.fetch(req('/api/demo/login','POST',{username:'demo-admin',code:codes['demo-admin']},{Origin:'https://evil.invalid','X-Turnstile-Token':'login-'+(++serial)}),s.env)).status,403);
 s.env.DEMO_LOGIN_LIMITER=localLimiter(1);await worker.fetch(req('/api/demo/login','POST',{username:'unknown',code:'wrong'}),s.env);const limited=await worker.fetch(req('/api/demo/login','POST',{username:'unknown',code:'wrong'}),s.env);assert.equal(limited.status,429);assert.equal(limited.headers.get('Retry-After'),'60');
}finally{t.mock.restoreAll();s.sqlite.close();}});

test('shared challenge cannot race Demo and anonymous endpoints into two writes',async t=>{siteverify(t);const s=setup();try{const a=await login(s.env,'demo-student-a');const proof='write-cross-endpoint-'+(++serial);const results=await Promise.all([worker.fetch(req('/api/demo/records','POST',input,{Cookie:a.cookie,'X-Demo-CSRF':a.csrf,'X-Turnstile-Token':proof}),s.env),worker.fetch(req('/api/feedback','POST',{...input,website:''},{'X-Turnstile-Token':proof}),s.env)]);assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);assert.equal(s.sqlite.prepare('SELECT count(*) AS n FROM feedback').get()!.n,1);}finally{t.mock.restoreAll();s.sqlite.close();}});
test('session expiration and server credential rotation invalidate prior cookies',async t=>{siteverify(t);const s=setup();try{const a=await login(s.env,'demo-student-a');s.env.DEMO_LOGIN_HASHES=JSON.stringify({...JSON.parse(hashes),'demo-student-a':'f'.repeat(64)});assert.equal((await worker.fetch(req('/api/demo/session','GET',undefined,{Cookie:a.cookie}),s.env)).status,401);s.env.DEMO_LOGIN_HASHES=hashes;const b=await login(s.env,'demo-student-b');s.sqlite.prepare("UPDATE challenge_tombstones SET expires_at=0 WHERE id LIKE 'demo-session:%'").run();assert.equal((await worker.fetch(req('/api/demo/session','GET',undefined,{Cookie:b.cookie}),s.env)).status,401);}finally{t.mock.restoreAll();s.sqlite.close();}});
test('D1 audit failure rolls back protected record deletion',async t=>{siteverify(t);const s=setup();try{const a=await login(s.env,'demo-student-a');const created=await worker.fetch(req('/api/demo/records','POST',input,{Cookie:a.cookie,'X-Demo-CSRF':a.csrf,'X-Turnstile-Token':'write-'+(++serial)}),s.env);const {id}=await created.json() as {id:string};s.sqlite.exec("CREATE TRIGGER reject_demo_audit BEFORE INSERT ON pilot_admin_audit BEGIN SELECT RAISE(ABORT,'synthetic audit fault'); END;");const result=await worker.fetch(req('/api/demo/records/'+encodeURIComponent(id),'DELETE',undefined,{Cookie:a.cookie,'X-Demo-CSRF':a.csrf,'X-Turnstile-Token':'write-'+(++serial)}),s.env);assert.equal(result.status,503);assert.equal(s.sqlite.prepare('SELECT count(*) AS n FROM feedback WHERE id=?').get(id)!.n,1);}finally{t.mock.restoreAll();s.sqlite.close();}});

test('public staging feedback rejects unmarked data without a DB write',async()=>{const s=setup();try{const result=await worker.fetch(req('/api/feedback','POST',{type:'idea',content:'不應在公開測試環境收集未標示的真實資料。',website:''}),s.env);assert.equal(result.status,400);assert.equal(s.sqlite.prepare('SELECT count(*) AS n FROM feedback').get()!.n,0);}finally{s.sqlite.close();}});
