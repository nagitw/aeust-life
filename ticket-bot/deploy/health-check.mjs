import { DatabaseSync } from 'node:sqlite';
import { execFileSync } from 'node:child_process';
const database=process.argv[2];
if(!database)throw new Error('Usage: node health-check.mjs PRIVATE_DATABASE_PATH');
let db;
try{
 const state=execFileSync('systemctl',['is-active','aeust-ticket'],{encoding:'utf8'}).trim();
 db=new DatabaseSync(database,{readOnly:true});
 const lease=db.prepare('SELECT expires FROM lease WHERE id=1').get();
 const healthy=state==='active'&&Number(lease?.expires)>Date.now();
 console.log(JSON.stringify({event:'bot_local_health',processActive:state==='active',leaseFresh:healthy,discordRoundtripVerified:false}));
 if(!healthy)process.exitCode=1;
}catch{console.log(JSON.stringify({event:'bot_local_health',healthy:false,discordRoundtripVerified:false}));process.exitCode=1;}
finally{db?.close();}
