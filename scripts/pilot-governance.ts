import { DatabaseSync } from 'node:sqlite';
import { createHash, randomUUID } from 'node:crypto';
import type { DemoAuth } from './demo-auth.ts';
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
export function parseRetentionDays(value: string|undefined): number|null {
  if(value===undefined||value==='')return null;
  if(!/^[1-9]\d{0,3}$/.test(value)||Number(value)>3650)throw new Error('invalid_retention_policy');
  return Number(value);
}
// Demo-only Node control surface. Not imported by the public Worker and not a school auth provider.
export class PilotGovernance {
  #db: DatabaseSync; #auth: DemoAuth;
  constructor(db: DatabaseSync,auth: DemoAuth){this.#db=db;this.#auth=auth;}
  #actor(token:string){const actor=this.#auth.authorize(token,'admin');if(!actor)throw new Error('forbidden');return actor.subject;}
  #transaction<T>(fn:()=>T):T{this.#db.exec('BEGIN IMMEDIATE');try{const result=fn();this.#db.exec('COMMIT');return result;}catch(error){this.#db.exec('ROLLBACK');throw error;}}
  #record(actor:string,action:string,target:string|null,reason:string,affected:number,now:number){
    this.#db.prepare('INSERT INTO pilot_admin_audit(id,actor_digest,action,target_digest,reason,affected,created_at) VALUES(?,?,?,?,?,?,?)').run(randomUUID(),actor,action,target?hash(target):null,reason,affected,new Date(now).toISOString());
  }
  retentionPreview(token:string,days:number|null,now=Date.now()):number{
    this.#actor(token);if(days===null)return 0;parseRetentionDays(String(days));
    return Number(this.#db.prepare('SELECT count(*) AS n FROM feedback WHERE created_at < ?').get(new Date(now-days*86400000).toISOString())!.n);
  }
  applyRetention(token:string,days:number|null,now=Date.now()):number{
    const actor=this.#actor(token);if(days===null)return 0;parseRetentionDays(String(days));
    return this.#transaction(()=>{const affected=Number(this.#db.prepare('DELETE FROM feedback WHERE created_at < ?').run(new Date(now-days*86400000).toISOString()).changes);this.#record(actor,'retention',null,'retention',affected,now);this.#db.prepare('DELETE FROM challenge_tombstones WHERE expires_at<=?').run(Math.floor(now/1000));return affected;});
  }
  deleteFeedback(token:string,id:string,reason:'data_subject_request'|'school_moderation',now=Date.now()):boolean{
    const actor=this.#actor(token);if(!['data_subject_request','school_moderation'].includes(reason)||id.length>128)throw new Error('invalid_request');
    return this.#transaction(()=>{const affected=Number(this.#db.prepare('DELETE FROM feedback WHERE id=?').run(id).changes);this.#record(actor,'delete_feedback',id,reason,affected,now);return affected===1;});
  }
  markReviewed(token:string,id:string,now=Date.now()):boolean{
    const actor=this.#actor(token);if(id.length>128)throw new Error('invalid_request');
    return this.#transaction(()=>{const found=!!this.#db.prepare('SELECT id FROM feedback WHERE id=?').get(id);if(found)this.#record(actor,'review_feedback',id,'school_moderation',1,now);return found;});
  }
  audit(token:string){this.#actor(token);return this.#db.prepare('SELECT * FROM pilot_admin_audit ORDER BY created_at DESC LIMIT 100').all();}
}
