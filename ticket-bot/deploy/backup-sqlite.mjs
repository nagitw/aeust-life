import { DatabaseSync, backup } from 'node:sqlite';
import { existsSync, mkdirSync, statSync, openSync, closeSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
const [sourceArg,destinationArg]=process.argv.slice(2);
if(!sourceArg||!destinationArg)throw new Error('Usage: node backup-sqlite.mjs SOURCE NEW_DESTINATION');
const source=resolve(sourceArg), destination=resolve(destinationArg);
if(source===destination||existsSync(destination)||!statSync(source).isFile())throw new Error('Refusing invalid source or existing destination');
mkdirSync(dirname(destination),{recursive:true,mode:0o700});
const db=new DatabaseSync(source,{readOnly:true});
try{
  // Reserve atomically in private mode BEFORE copying any SQLite page.
  // wx rejects existing files/symlinks; failed private partials require operator review.
  const reserved=openSync(destination,'wx',0o600);closeSync(reserved);
  await backup(db,destination);
}finally{db.close();}
const restored=new DatabaseSync(destination,{readOnly:true});
try{if(restored.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw new Error('Backup integrity failed');}finally{restored.close();}
console.log(JSON.stringify({event:'sqlite_backup_verified',contentLogged:false}));
