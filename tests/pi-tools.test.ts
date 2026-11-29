import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
test('Pi backup helper preserves synthetic WAL data, integrity and refuses existing destinations',()=>{
 const dir=mkdtempSync(join(tmpdir(),'aeust-pi-backup-')),source=join(dir,'source.sqlite'),destination=join(dir,'backup.sqlite');
 const db=new DatabaseSync(source);db.exec('PRAGMA journal_mode=WAL;CREATE TABLE sample(id TEXT PRIMARY KEY);INSERT INTO sample VALUES(\'synthetic\')');
 const script=fileURLToPath(new URL('../ticket-bot/deploy/backup-sqlite.mjs',import.meta.url));
 try{
  const output=execFileSync(process.execPath,[script,source,destination],{encoding:'utf8',windowsHide:true});assert.match(output,/sqlite_backup_verified/);assert.equal(output.includes('synthetic'),false);
  const restored=new DatabaseSync(destination,{readOnly:true});try{assert.equal(restored.prepare('SELECT id FROM sample').get()!.id,'synthetic');}finally{restored.close();}
  assert.throws(()=>execFileSync(process.execPath,[script,source,destination],{stdio:'pipe',windowsHide:true}));
 }finally{db.close();}
});

test('POSIX backup is private and refuses destination symlinks', {skip:process.platform==='win32'}, async()=>{
 const {symlinkSync,statSync,readFileSync}=await import('node:fs');
 const dir=mkdtempSync(join(tmpdir(),'aeust-pi-private-')),source=join(dir,'source.sqlite'),destination=join(dir,'backup.sqlite');
 const db=new DatabaseSync(source);db.exec('CREATE TABLE sample(id TEXT)');db.close();
 const script=fileURLToPath(new URL('../ticket-bot/deploy/backup-sqlite.mjs',import.meta.url));
 execFileSync(process.execPath,[script,source,destination],{stdio:'pipe'});
 assert.equal(statSync(destination).mode&0o777,0o600);
 const before=readFileSync(source);const link=join(dir,'symlink.sqlite');symlinkSync(source,link);
 assert.throws(()=>execFileSync(process.execPath,[script,source,link],{stdio:'pipe'}));assert.deepEqual(readFileSync(source),before);
});

test('rollback guard rejects pending restart, deactivation, jobs and failed queries',()=>{
 const bash=process.platform==='win32'?'C:/Program Files/Git/bin/bash.exe':'/bin/bash';
 const guard=fileURLToPath(new URL('../ticket-bot/deploy/assert-stopped.sh',import.meta.url)).replaceAll('\\','/').replaceAll('\\','/');
 const program='source "$1"; systemctl() { printf "%s\\n" "$MOCK_SYSTEMD_PROPERTIES"; return "$MOCK_SYSTEMD_EXIT"; }; assert_bot_stopped';
 const invoke=(properties:string,exit='0')=>execFileSync(bash,['-c',program,'guard-test',guard],{stdio:'pipe',windowsHide:true,env:{...process.env,MOCK_SYSTEMD_PROPERTIES:properties,MOCK_SYSTEMD_EXIT:exit}});
 invoke('ActiveState=inactive\nSubState=dead\nJob=0');
 for(const properties of ['ActiveState=activating\nSubState=auto-restart\nJob=0','ActiveState=deactivating\nSubState=stop-sigterm\nJob=0','ActiveState=inactive\nSubState=dead\nJob=123','ActiveState=active\nSubState=running\nJob=0','ActiveState=inactive\nSubState=dead'])assert.throws(()=>invoke(properties));
 assert.throws(()=>invoke('ActiveState=inactive\nSubState=dead\nJob=0','1'));
});
