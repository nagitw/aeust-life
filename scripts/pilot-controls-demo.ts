import { randomBytes } from 'node:crypto';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { openLocalDatabase } from './sqlite-adapter.ts';
import { DemoAuth } from './demo-auth.ts';
import { PilotGovernance } from './pilot-governance.ts';
mkdirSync('.local',{recursive:true});const directory=mkdtempSync(resolve('.local/phase2-demo-'));
const {sqlite}=openLocalDatabase(join(directory,'synthetic.sqlite'));
try{
 const codes={'demo-student-a':randomBytes(32).toString('base64url'),'demo-student-b':randomBytes(32).toString('base64url'),'demo-admin':randomBytes(32).toString('base64url')};
 const auth=new DemoAuth('demo-local',codes);const admin=auth.login('demo-admin',codes['demo-admin'])!,student=auth.login('demo-student-a',codes['demo-student-a'])!;
 const governance=new PilotGovernance(sqlite,auth);
 sqlite.prepare('INSERT INTO feedback(id,type,content,created_at) VALUES(?,?,?,?)').run('synthetic-old','idea','[DEMO-SYNTHETIC] 資料生命週期演練。',new Date(Date.now()-100*86400000).toISOString());
 const preview=governance.retentionPreview(admin,90);const removed=governance.applyRetention(admin,90);
 const deleted=auth.deleteAccount(admin,'demo-student-a');
 const report={scope:'LOCAL SYNTHETIC DEMO ONLY',roleIsolation:auth.authorize(student,'admin')===null,retentionPreview:preview,retentionRemoved:removed,demoAccountDeleted:deleted,studentSessionRevoked:auth.authorize(student)===null,auditEvents:governance.audit(admin).length,schoolIdentityVerified:false,publicAuthenticationEndpoint:false,secretsLogged:false};
 writeFileSync(join(directory,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}finally{sqlite.close();}
