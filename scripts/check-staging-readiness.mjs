import { readFile } from 'node:fs/promises';
const file=process.argv[2]??'backend/wrangler.staging.example.jsonc';
const config=JSON.parse(await readFile(file,'utf8'));
const missing=[];
if(config.vars?.TURNSTILE_SECRET_KEY)throw new Error('Secrets must use Worker secret storage, never tracked vars');
const limits=new Map((config.ratelimits??[]).map(item=>[item.name,item.namespace_id]));
if(limits.get('FEEDBACK_LIMITER')!=='2001'||limits.get('GLOBAL_LIMITER')!=='2002')throw new Error('Staging limiter namespaces must be isolated');
if(config.name!=='aeust-life-api-staging'||config.vars?.ENVIRONMENT!=='staging')throw new Error('Refusing non-staging config');
const origin=config.vars?.ALLOWED_ORIGINS;
if(!origin||origin.includes('REPLACE_'))missing.push('approved exact HTTPS staging origin/zone');
else{const parsed=new URL(origin);if(parsed.protocol!=='https:'||parsed.origin!==origin||parsed.username||parsed.password)throw new Error('Invalid origin');if(config.vars.TURNSTILE_HOSTNAME!==parsed.hostname)throw new Error('Hostname mismatch');}
const database=config.d1_databases?.find(d=>d.binding==='DB');
if(database?.database_name!=='aeust-life-feedback-staging')throw new Error('Refusing unexpected DB name');
if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(database.database_id??'')||/^0{8}/.test(database.database_id??''))missing.push('separate staging D1 UUID');
if(!config.routes?.length||config.routes.some(r=>String(r.pattern).includes('REPLACE_')||String(r.zone_name).includes('REPLACE_')))missing.push('approved staging route and zone');
if(!process.env.PUBLIC_TURNSTILE_SITEKEY)missing.push('staging public widget key');
console.log(JSON.stringify({status:missing.length?'BLOCKED':'LOCAL_CONFIG_READY',missing,secretStatus:'Worker secret presence must be checked by operator; no secret values read',accountStatus:'NOT CHECKED by this local tool; operator must run wrangler whoami',remoteOperationsExecuted:false},null,2));
if(missing.length)process.exitCode=2;
