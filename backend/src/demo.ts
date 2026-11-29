import type { Env } from './types.ts';
import { verifyChallenge } from './turnstile.ts';
import { validateFeedback } from '../../shared/feedback.ts';
interface Result { success: boolean; meta?: {changes?:number} }
interface Statement {
  bind(...values:(string|number|null)[]): Statement;
  run():Promise<Result>;
  first<T=Record<string,unknown>>():Promise<T|null>;
  all<T=Record<string,unknown>>():Promise<{results:T[]}>;
}
interface Database { prepare(sql:string):Statement; batch(statements:Statement[]):Promise<Result[]> }
const users=['demo-student-a','demo-student-b','demo-admin'] as const;
type User=typeof users[number];
interface Session { username:User;role:'student'|'admin';csrf:string;key:string;token:string }
const cookieName='__Host-aeust-demo';
const encoder=new TextEncoder();
const hex=(bytes:ArrayBuffer)=>[...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,'0')).join('');
async function sha(value:string){return hex(await crypto.subtle.digest('SHA-256',encoder.encode(value)));}
async function hmac(secret:string,value:string){const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return hex(await crypto.subtle.sign('HMAC',key,encoder.encode(value)));}
function equal(a:string,b:string){if(a.length!==b.length)return false;let difference=0;for(let i=0;i<a.length;i++)difference|=a.charCodeAt(i)^b.charCodeAt(i);return difference===0;}
function randomToken(){const bytes=crypto.getRandomValues(new Uint8Array(32));return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');}
function reply(status:number,body:unknown,extra:Record<string,string>={}){return Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",...extra}});}
async function jsonBody(request:Request):Promise<Record<string,unknown>|null>{
 if(request.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase()!=='application/json')return null;
 if(Number(request.headers.get('Content-Length')??0)>8192)return null;
 const reader=request.body?.getReader();if(!reader)return null;const chunks:Uint8Array[]=[];let length=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>8192){await reader.cancel();return null;}chunks.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 try{const value:unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));return value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:null;}catch{return null;}
}
function credentialHashes(env:Env):Record<User,string>|null{
 try{const value=JSON.parse(env.DEMO_LOGIN_HASHES??'') as Record<string,unknown>;if(Object.keys(value).length!==3||users.some(user=>typeof value[user]!=='string'||!(/^[a-f0-9]{64}$/).test(value[user] as string)))return null;return value as Record<User,string>;}catch{return null;}
}
async function sessionKey(env:Env,hashes:Record<User,string>,user:User,token:string){return `demo-session:v1:${user}:${hashes[user].slice(0,16)}:${await hmac(env.DEMO_SESSION_SECRET!,token)}`;}
async function authenticate(request:Request,env:Env,db:Database,hashes:Record<User,string>):Promise<Session|null>{
 const cookies=(request.headers.get('Cookie')??'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(cookieName+'='));
 if(cookies.length!==1)return null;const token=cookies[0]!.slice(cookieName.length+1);if(!/^[A-Za-z0-9_-]{43}$/.test(token))return null;
 const keys=await Promise.all(users.map(user=>sessionKey(env,hashes,user,token)));
 const row=await db.prepare('SELECT id FROM challenge_tombstones WHERE id IN (?,?,?) AND expires_at>? LIMIT 1').bind(...keys,Math.floor(Date.now()/1000)).first<{id:string}>();
 if(!row)return null;const username=users[keys.indexOf(row.id)];if(!username)return null;
 return {username,role:username==='demo-admin'?'admin':'student',csrf:await hmac(env.DEMO_SESSION_SECRET!,'csrf:v1:'+token),key:row.id,token};
}
async function consumeChallenge(request:Request,env:Env,db:Database,action:'feedback'|'demo-login'):Promise<Response|null>{
 const proof=await verifyChallenge(request,env,fetch,Date.now(),action);
 if(!proof.ok||!proof.fingerprint)return reply(proof.ok?403:proof.status,{ok:false,message:'請完成新的安全驗證。'});
 const id='challenge-v1:'+proof.fingerprint;
 const claim=await db.prepare('INSERT OR IGNORE INTO challenge_tombstones(id,expires_at) SELECT ?,? WHERE NOT EXISTS(SELECT 1 FROM feedback WHERE id=?)').bind(id,Math.floor(Date.now()/1000)+330,id).run();
 if(!claim.success)throw new Error('claim_failed');
 return claim.meta?.changes===1?null:reply(409,{ok:false,message:'此安全驗證已使用，請重新驗證。'});
}
function syntheticInput(value:Record<string,unknown>|null){
 if(!value||Object.keys(value).length!==2||!('type'in value)||!('content'in value))return null;
 const validation=validateFeedback({...value,website:''});
 return validation.ok&&validation.value.content.startsWith('[DEMO-SYNTHETIC]')?validation.value:null;
}
export async function handleDemo(request:Request,env:Env):Promise<Response>{
 if(env.ENVIRONMENT!=='staging'||env.DEMO_ENABLED!=='true')return reply(404,{ok:false});
 try{
  const hashes=credentialHashes(env),db=env.DB as unknown as Database;
  if(!hashes||!env.DEMO_SESSION_SECRET||env.DEMO_SESSION_SECRET.length<32||!env.DEMO_LOGIN_LIMITER||!env.FEEDBACK_LIMITER||!env.GLOBAL_LIMITER||!db||typeof db.batch!=='function')return reply(503,{ok:false,message:'展示服務尚未完成設定。'});
  const probe=db.prepare('SELECT 1');if(typeof probe.first!=='function'||typeof probe.all!=='function')return reply(503,{ok:false});
  const expectedOrigin=env.ALLOWED_ORIGINS;
  if(new URL(expectedOrigin).origin!==expectedOrigin||new URL(request.url).origin!==expectedOrigin)return reply(403,{ok:false});
  const origin=request.headers.get('Origin');
  if((origin&&origin!==expectedOrigin)||request.headers.get('Sec-Fetch-Site')==='cross-site'||(!['GET','HEAD'].includes(request.method)&&origin!==expectedOrigin))return reply(403,{ok:false,message:'請從展示網站操作。'});
  const address=request.headers.get('CF-Connecting-IP');if(!address)return reply(503,{ok:false});
  const source=await env.FEEDBACK_LIMITER.limit({key:'demo:source:'+address});
  const global=source.success?await env.GLOBAL_LIMITER.limit({key:'demo:all'}):{success:false};
  if(!source.success||!global.success)return reply(429,{ok:false,message:'操作頻率過高，請稍後再試。'},{'Retry-After':'60'});
  const path=new URL(request.url).pathname;
  if(path==='/api/demo/login'){
   if(request.method!=='POST')return reply(405,{ok:false},{Allow:'POST'});
   const body=await jsonBody(request);
   if(!body||Object.keys(body).length!==2||typeof body.username!=='string'||typeof body.code!=='string'||body.code.length>128)return reply(400,{ok:false});
   const username=users.find(user=>user===body.username);
   const limit=await env.DEMO_LOGIN_LIMITER.limit({key:'demo:login:'+(username??'unknown')});
   if(!limit.success)return reply(429,{ok:false,message:'登入嘗試過多，請一分鐘後重試。'},{'Retry-After':'60'});
   const actual=await sha(body.code);const expected=username?hashes[username]:'0'.repeat(64);
   if(!equal(actual,expected)||!username)return reply(401,{ok:false,message:'展示帳號或登入碼不正確。'});
   const rejected=await consumeChallenge(request,env,db,'demo-login');if(rejected)return rejected;
   const token=randomToken(),key=await sessionKey(env,hashes,username,token),expires=Math.floor(Date.now()/1000)+1800;
   const stored=await db.prepare('INSERT INTO challenge_tombstones(id,expires_at) VALUES(?,?)').bind(key,expires).run();if(!stored.success)throw new Error('session_write_failed');
   await db.prepare('DELETE FROM challenge_tombstones WHERE expires_at<=?').bind(Math.floor(Date.now()/1000)).run();
   return reply(200,{ok:true},{'Set-Cookie':`${cookieName}=${token}; Path=/; Max-Age=1800; Secure; HttpOnly; SameSite=Strict`});
  }
  const session=await authenticate(request,env,db,hashes);if(!session)return reply(401,{ok:false,message:'請先登入展示帳號。'});
  if(!['GET','HEAD'].includes(request.method)&&!equal(request.headers.get('X-Demo-CSRF')??'',session.csrf))return reply(403,{ok:false,message:'操作驗證失敗，請重新登入。'});
  if(path==='/api/demo/session')return request.method==='GET'?reply(200,{ok:true,username:session.username,role:session.role,csrf:session.csrf,demo:true}):reply(405,{ok:false},{Allow:'GET'});
  if(path==='/api/demo/logout'){
   if(request.method!=='POST')return reply(405,{ok:false},{Allow:'POST'});
   const result=await db.prepare('DELETE FROM challenge_tombstones WHERE id=?').bind(session.key).run();if(!result.success)throw new Error('logout_failed');
   return reply(200,{ok:true},{'Set-Cookie':`${cookieName}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Strict`});
  }
  if(path==='/api/demo/admin/audit'){
   if(session.role!=='admin')return reply(403,{ok:false});if(request.method!=='GET')return reply(405,{ok:false},{Allow:'GET'});
   const rows=await db.prepare('SELECT id,actor_digest,action,target_digest,reason,affected,created_at FROM pilot_admin_audit ORDER BY created_at DESC LIMIT 20').all();
   return reply(200,{ok:true,records:rows.results});
  }
  const pattern=session.role==='admin'?'demo:%':`demo:${session.username}:%`;
  if(path==='/api/demo/records'){
   if(request.method==='GET'){const rows=await db.prepare('SELECT id,type,content,created_at FROM feedback WHERE id LIKE ? ORDER BY created_at DESC LIMIT 20').bind(pattern).all();return reply(200,{ok:true,records:rows.results});}
   if(request.method!=='POST')return reply(405,{ok:false},{Allow:'GET, POST'});
   const input=syntheticInput(await jsonBody(request));if(!input)return reply(400,{ok:false,message:'僅接受標示 [DEMO-SYNTHETIC] 的合成展示資料。'});
   const rejected=await consumeChallenge(request,env,db,'feedback');if(rejected)return rejected;
   const id=`demo:${session.username}:${crypto.randomUUID()}`;
   const result=await db.prepare('INSERT INTO feedback(id,type,content) VALUES(?,?,?)').bind(id,input.type,input.content).run();if(!result.success||result.meta?.changes!==1)throw new Error('record_write_failed');
   return reply(201,{ok:true,id});
  }
  const match=path.match(/^\/api\/demo\/records\/(demo%3A[^/]+|demo:[^/]+)$/i);
  if(match){
   const id=decodeURIComponent(match[1]!);if(!/^demo:demo-(student-[ab]|admin):[a-f0-9-]{36}$/.test(id))return reply(404,{ok:false});
   if(!['PATCH','DELETE'].includes(request.method))return reply(405,{ok:false},{Allow:'PATCH, DELETE'});
   const owned=await db.prepare('SELECT id FROM feedback WHERE id=? AND id LIKE ?').bind(id,pattern).first();if(!owned)return reply(404,{ok:false});
   const input=request.method==='PATCH'?syntheticInput(await jsonBody(request)):null;if(request.method==='PATCH'&&!input)return reply(400,{ok:false});
   const rejected=await consumeChallenge(request,env,db,'feedback');if(rejected)return rejected;
   if(request.method==='PATCH'){const result=await db.prepare('UPDATE feedback SET type=?,content=? WHERE id=? AND id LIKE ?').bind(input!.type,input!.content,id,pattern).run();if(!result.success)throw new Error('update_failed');return reply(result.meta?.changes===1?200:404,{ok:result.meta?.changes===1});}
   const statements=[db.prepare('DELETE FROM feedback WHERE id=? AND id LIKE ?').bind(id,pattern),db.prepare("INSERT INTO pilot_admin_audit(id,actor_digest,action,target_digest,reason,affected,created_at) SELECT ?,?,'delete_feedback',?,'school_moderation',1,? WHERE changes()=1").bind(crypto.randomUUID(),await sha(session.username),await sha(id),new Date().toISOString())];
   const results=await db.batch(statements);if(results.some(result=>!result.success))throw new Error('delete_failed');return reply(results[0]?.meta?.changes===1?200:404,{ok:results[0]?.meta?.changes===1});
  }
  return reply(404,{ok:false});
 }catch{console.warn(JSON.stringify({event:'demo_service_unavailable',status:503}));return reply(503,{ok:false,message:'展示服務暫時無法使用，請稍後再試。'});}
}
