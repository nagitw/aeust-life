import { spawn, execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
const origin=process.env.STAGING_ORIGIN;
if(!origin){console.log(JSON.stringify({status:'BLOCKED',reason:'STAGING_ORIGIN not supplied; no network request made'}));process.exit(2);}
const url=new URL(origin);
if(url.protocol!=='https:'||url.username||url.password||url.port||url.pathname!=='/'||url.search||url.hash)throw new Error('Supply exact approved HTTPS staging origin, no path/credentials');
const executable=process.env.OPENSSL_PATH??'C:/Program Files/Git/usr/bin/openssl.exe';
const toolVersion=execFileSync(executable,['version'],{encoding:'utf8',windowsHide:true,timeout:5000}).trim();
const groups=execFileSync(executable,['list','-tls-groups','-tls1_3'],{encoding:'utf8',windowsHide:true,timeout:5000});
if(!groups.includes('X25519MLKEM768')){console.log(JSON.stringify({status:'UNSUPPORTED',toolVersion,reason:'Required group unavailable; no network request made'}));process.exit(2);}
const args=['s_client','-connect',url.hostname+':443','-servername',url.hostname,'-verify_hostname',url.hostname,'-verify_return_error','-tls1_3','-groups','X25519MLKEM768','-brief'];
if(process.env.TLS_CA_FILE)args.push('-CAfile',process.env.TLS_CA_FILE);
const result=await new Promise((resolveRun,reject)=>{const child=spawn(executable,args,{windowsHide:true});let output='';const timeout=setTimeout(()=>{child.kill();reject(new Error('TLS probe timeout'));},15000);child.stdout.on('data',d=>output+=d);child.stderr.on('data',d=>output+=d);child.once('error',error=>{clearTimeout(timeout);reject(error);});child.once('exit',code=>{clearTimeout(timeout);resolveRun({code,output});});child.stdin.end();});
const pass=result.code===0&&result.output.includes('TLSv1.3')&&result.output.includes('X25519MLKEM768')&&/Verification: OK/.test(result.output);
const report={status:pass?'PASS':'FAIL',scope:'TLS CLIENT TO PROVIDED STAGING EDGE ONLY',toolVersion,origin:url.origin,command:[executable,...args],...result,edgeToOrigin:'UNVERIFIED',applicationEncryption:'NOT IMPLIED',d1Storage:'UNVERIFIED',discordTransport:'UNVERIFIED'};
await mkdir('.local/phase2',{recursive:true});await writeFile('.local/phase2/staging-tls.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));if(!pass)process.exitCode=1;
