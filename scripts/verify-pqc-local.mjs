import { spawn } from 'node:child_process';
import { createServer, connect } from 'node:net';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const executable=process.env.OPENSSL_PATH??'C:/Program Files/Git/usr/bin/openssl.exe';
async function run(args,input=''){
 return await new Promise((resolveRun,reject)=>{
  const child=spawn(executable,args,{windowsHide:true});let output='';
  const timeout=setTimeout(()=>{child.kill();reject(new Error('OpenSSL timeout'));},15000);
  child.stdout.on('data',d=>output+=d);child.stderr.on('data',d=>output+=d);child.once('error',reject);
  child.once('exit',code=>{clearTimeout(timeout);resolveRun({code,output});});child.stdin.end(input);
 });
}
const version=await run(['version']);const groups=await run(['list','-tls-groups','-tls1_3']);
const supported=groups.code===0&&groups.output.includes('X25519MLKEM768');
await mkdir('.local',{recursive:true});
const directory=await mkdtemp(resolve('.local/pqc-lab-'));
if(!supported){await writeFile(resolve(directory,'report.json'),JSON.stringify({status:'UNSUPPORTED',tool:version.output.trim(),stage:'BLOCKED: no staging endpoint'},null,2));throw new Error('Installed OpenSSL does not advertise required group');}
const certificate=resolve(directory,'localhost.crt'), key=resolve(directory,'localhost.key');
const generated=await run(['req','-x509','-newkey','ed25519','-nodes','-days','1','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost','-keyout',key,'-out',certificate]);
if(generated.code!==0)throw new Error('Local certificate generation failed');
const probe=createServer();await new Promise(r=>probe.listen(0,'127.0.0.1',r));const port=probe.address().port;await new Promise(r=>probe.close(r));
const serverArgs=['s_server','-accept',`127.0.0.1:${port}`,'-cert',certificate,'-key',key,'-tls1_3','-groups','X25519MLKEM768','-www','-quiet'];
const server=spawn(executable,serverArgs,{windowsHide:true,stdio:'ignore'});
try{
 await new Promise((ready,reject)=>{let attempts=0;const check=()=>{const connection=connect(port,'127.0.0.1');connection.once('connect',()=>{connection.destroy();ready();});connection.once('error',()=>{connection.destroy();if(++attempts>40)reject(new Error('Local TLS server unavailable'));else setTimeout(check,50);});};server.once('error',reject);check();});
 const args=['s_client','-connect',`127.0.0.1:${port}`,'-servername','localhost','-verify_hostname','localhost','-CAfile',certificate,'-verify_return_error','-tls1_3','-groups','X25519MLKEM768','-brief'];
 const result=await run(args,'GET / HTTP/1.0\r\nHost: localhost\r\n\r\n');
 const passed=result.code===0&&result.output.includes('TLSv1.3')&&result.output.includes('X25519MLKEM768')&&/Verification: OK/.test(result.output);
 const report={status:passed?'PASS':'FAIL',scope:'LOCAL TOOLCHAIN LAB ONLY',tool:version.output.trim(),command:[executable,...args],negotiatedGroup:'X25519MLKEM768',output:result.output,staging:'BLOCKED: no staging endpoint',browserToEdge:'UNVERIFIED',edgeToOrigin:'UNVERIFIED',applicationEncryption:'not introduced',d1Storage:'UNVERIFIED',discordTransport:'UNVERIFIED'};
 await writeFile(resolve(directory,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));if(!passed)process.exitCode=1;
}finally{server.kill();}
