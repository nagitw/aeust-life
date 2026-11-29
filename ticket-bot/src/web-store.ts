import { DatabaseSync } from 'node:sqlite';
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { readFileSync, existsSync, statSync } from 'node:fs';
export const WEB_APPLICATION_ID = 1096243028;
export type WebStatus = 'received'|'pending'|'in_progress'|'completed'|'closed';
export interface WebTicket { id:string; type:string; content:string; status:WebStatus; notification:'pending'|'delivered'|'blocked'; tracking_hash:string; request_hash:string; payload_hash:string; created_at:number; revoked_at:number|null; claimed_guild_id:string|null; claimed_user_id:string|null; channel_id:string|null }
export interface WebInput { type:string; content:string; website:string; requestKey:string }
export const hash = (value:string) => createHash('sha256').update(value).digest('hex');
export class WebStore {
 readonly db:DatabaseSync;
 constructor(path:string) {
  // Inspect existing files read-only before *any* pragma that can write or migrate.
  if (existsSync(path) && statSync(path).size>0) {
   const probe=new DatabaseSync(path,{readOnly:true});
   try { if (Number(probe.prepare('PRAGMA application_id').get()!.application_id)!==WEB_APPLICATION_ID || Number(probe.prepare('PRAGMA user_version').get()!.user_version)!==1) throw new Error('unrelated_web_database'); }
   finally {probe.close();}
  }
  this.db=new DatabaseSync(path);
  try {
   this.db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;');
   if (Number(this.db.prepare('PRAGMA application_id').get()!.application_id)===0) {
    this.transaction(()=>{
     if(this.db.prepare("SELECT name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'").get()) throw new Error('unrelated_web_database');
     this.db.exec(readFileSync(new URL('../migrations/web/001.sql',import.meta.url),'utf8'));
    });
   }
   this.db.exec('PRAGMA journal_mode=WAL;');
  } catch(error) { this.db.close(); throw error; }
 }
 close(){this.db.close();}
 transaction<T>(fn:()=>T):T {this.db.exec('BEGIN IMMEDIATE');try{const result=fn();this.db.exec('COMMIT');return result;}catch(error){this.db.exec('ROLLBACK');throw error;}}
 get(id:string):WebTicket|null{return (this.db.prepare('SELECT * FROM web_tickets WHERE id=?').get(id) as unknown as WebTicket|undefined)??null;}
 createTicket(input:WebInput,secret:string,now=Date.now()) {
  const requestHash=hash(input.requestKey), payloadHash=hash(JSON.stringify([input.type,input.content,input.website]));
  const token=createHmac('sha256',secret).update('tracking:'+input.requestKey).digest('base64url');
  return this.transaction(()=>{
   const old=this.db.prepare('SELECT * FROM web_tickets WHERE request_hash=?').get(requestHash) as unknown as WebTicket|undefined;
   if(old){if(old.revoked_at!==null)throw new Error('revoked');if(old.payload_hash!==payloadHash)throw new Error('conflict');return {...old,token};}
   const id=randomUUID();
   this.db.prepare('INSERT INTO web_tickets(id,type,content,tracking_hash,request_hash,payload_hash,created_at) VALUES(?,?,?,?,?,?,?)').run(id,input.type,input.content,hash(token),requestHash,payloadHash,now);
   this.db.prepare('INSERT INTO web_outbox(ticket_id) VALUES(?)').run(id);
   return {...this.get(id)!,token};
  });
 }
 authenticate(id:string,token:string):WebTicket|null {const row=this.get(id);return row && row.revoked_at===null && row.tracking_hash===hash(token)?row:null;}
 issueClaim(id:string,token:string,now=Date.now()):{code:string;expiresAt:number}|null {
  return this.transaction(()=>{const row=this.authenticate(id,token);if(!row||row.claimed_user_id)return null;
   this.db.prepare('DELETE FROM web_claims WHERE ticket_id=? OR expires_at<?').run(id,now);
   const code=randomBytes(32).toString('base64url'), expiresAt=now+5*60_000;
   this.db.prepare('INSERT INTO web_claims(code_hash,ticket_id,expires_at) VALUES(?,?,?)').run(hash(code),id,expiresAt);return {code,expiresAt};});
 }
 redeemClaim(code:string,guildId:string,userId:string,now=Date.now()):WebTicket|null {
  return this.transaction(()=>{const claim=this.db.prepare('SELECT ticket_id FROM web_claims WHERE code_hash=? AND consumed_at IS NULL AND expires_at>?').get(hash(code),now);if(!claim)return null;
   const row=this.get(String(claim.ticket_id));if(!row||row.revoked_at!==null||row.claimed_user_id)return null;
   this.db.prepare('UPDATE web_claims SET consumed_at=? WHERE code_hash=?').run(now,hash(code));
   this.db.prepare('UPDATE web_tickets SET claimed_guild_id=?,claimed_user_id=? WHERE id=?').run(guildId,userId,row.id);return this.get(row.id);});
 }
 setStatus(id:string,status:WebStatus):boolean {return this.db.prepare('UPDATE web_tickets SET status=? WHERE id=?').run(status,id).changes===1;}
 revoke(id:string,now=Date.now()):boolean{return this.transaction(()=>{this.db.prepare('DELETE FROM web_claims WHERE ticket_id=?').run(id);return this.db.prepare('UPDATE web_tickets SET revoked_at=? WHERE id=? AND revoked_at IS NULL').run(now,id).changes===1;});}
 rateLimit(key:string,limit:number,windowMs:number,now=Date.now()):boolean {
  return this.transaction(()=>{const row=this.db.prepare('SELECT * FROM web_limits WHERE key=?').get(key);if(!row||Number(row.window_start)+windowMs<=now){this.db.prepare('INSERT INTO web_limits(key,window_start,count) VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET window_start=excluded.window_start,count=1').run(key,now);return true;}if(Number(row.count)>=limit)return false;this.db.prepare('UPDATE web_limits SET count=count+1 WHERE key=?').run(key);return true;});
 }
}
