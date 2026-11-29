import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openLocalDatabase } from '../scripts/sqlite-adapter.ts';
import { DemoAuth } from '../scripts/demo-auth.ts';
import { PilotGovernance, parseRetentionDays } from '../scripts/pilot-governance.ts';
function setup(){const local=openLocalDatabase();const codes={'demo-student-a':'a'.repeat(32),'demo-student-b':'b'.repeat(32),'demo-admin':'c'.repeat(32)};const auth=new DemoAuth('demo-local',codes);return {...local,auth,admin:auth.login('demo-admin',codes['demo-admin'])!,student:auth.login('demo-student-a',codes['demo-student-a'])!};}
test('retention is disabled unless explicitly configured and malformed policies are rejected',()=>{
 assert.equal(parseRetentionDays(undefined),null);assert.equal(parseRetentionDays(''),null);assert.equal(parseRetentionDays('90'),90);
 for(const value of ['0','-1','1.5','3651','NaN',' 90 ','1e2'])assert.throws(()=>parseRetentionDays(value));
});
test('governance denies non-admin, previews retention, deletes only expired synthetic feedback and audits no content',()=>{
 const s=setup();try{const g=new PilotGovernance(s.sqlite,s.auth);const now=Date.now();const old=new Date(now-100*86400000).toISOString();
 s.sqlite.prepare('INSERT INTO feedback(id,type,content,created_at) VALUES(?,?,?,?)').run('old','idea','合成資料不得出現在管理稽核。',old);
 s.sqlite.prepare('INSERT INTO feedback(id,type,content) VALUES(?,?,?)').run('fresh','bug','這是仍應保留的合成測試內容。');
 assert.throws(()=>g.retentionPreview(s.student,90,now));assert.equal(g.retentionPreview(s.admin,90,now),1);
 assert.equal(g.applyRetention(s.admin,null,now),0);assert.equal(g.applyRetention(s.admin,90,now),1);
 assert.equal(s.sqlite.prepare('SELECT count(*) AS n FROM feedback').get()!.n,1);
 const audit=JSON.stringify(g.audit(s.admin));assert.equal(audit.includes('合成資料'),false);assert.equal(audit.includes(s.admin),false);
 }finally{s.sqlite.close();}
});
test('moderation and privacy deletion are admin-only, transactional and prevent replay after deletion',()=>{
 const s=setup();try{const g=new PilotGovernance(s.sqlite,s.auth);const id='challenge-v1:'+'a'.repeat(64);
 s.sqlite.prepare('INSERT INTO feedback(id,type,content) VALUES(?,?,?)').run(id,'idea','待刪除的合成內容不得留在稽核。');
 assert.throws(()=>g.deleteFeedback(s.student,id,'data_subject_request'));assert.equal(g.markReviewed(s.admin,id),true);
 assert.equal(g.deleteFeedback(s.admin,id,'data_subject_request'),true);
 const replay=s.sqlite.prepare('INSERT OR IGNORE INTO feedback(id,type,content) VALUES(?,?,?)').run(id,'idea','重放的合成內容不應再次寫入。');assert.equal(replay.changes,0);
 assert.equal(s.sqlite.prepare('SELECT count(*) AS n FROM feedback').get()!.n,0);
 assert.equal(JSON.stringify(g.audit(s.admin)).includes('待刪除'),false);
 }finally{s.sqlite.close();}
});
test('governance audit failure rolls back deletion and migration can roll back on an isolated empty governance store',()=>{
 const s=setup();try{const g=new PilotGovernance(s.sqlite,s.auth);
 s.sqlite.prepare('INSERT INTO feedback(id,type,content) VALUES(?,?,?)').run('kept','idea','交易失敗時必須保留的合成資料。');
 s.sqlite.exec("CREATE TRIGGER fail_audit BEFORE INSERT ON pilot_admin_audit BEGIN SELECT RAISE(ABORT,'synthetic audit failure'); END;");
 assert.throws(()=>g.deleteFeedback(s.admin,'kept','data_subject_request'));assert.equal(s.sqlite.prepare('SELECT count(*) AS n FROM feedback').get()!.n,1);
 s.sqlite.exec('DROP TRIGGER fail_audit');
 s.sqlite.exec(readFileSync(new URL('../database/rollback/0002_pilot_governance.sql',import.meta.url),'utf8'));
 assert.equal(s.sqlite.prepare('SELECT count(*) AS n FROM feedback').get()!.n,1);
 }finally{s.sqlite.close();}
});
