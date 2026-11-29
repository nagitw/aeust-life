import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync,mkdtempSync,writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const script=fileURLToPath(new URL('../scripts/check-staging-readiness.mjs',import.meta.url));
const example=JSON.parse(readFileSync(new URL('../backend/wrangler.staging.example.jsonc',import.meta.url),'utf8'));
function run(config:typeof example){const directory=mkdtempSync(join(tmpdir(),'aeust-staging-config-'));const file=join(directory,'config.jsonc');writeFileSync(file,JSON.stringify(config));return execFileSync(process.execPath,[script,file],{encoding:'utf8',stdio:'pipe',windowsHide:true,env:{...process.env,PUBLIC_TURNSTILE_SITEKEY:'synthetic-public-key'}});}
function ready(){const config=structuredClone(example);config.vars.ALLOWED_ORIGINS='https://staging.example.invalid';config.vars.TURNSTILE_HOSTNAME='staging.example.invalid';config.routes=[{pattern:'staging.example.invalid/api/*',zone_name:'example.invalid'}];config.d1_databases[0].database_id='11111111-1111-4111-8111-111111111111';return config;}
test('staging checker rejects placeholders and validates only local config without pretending cloud access',()=>{
 assert.throws(()=>run(example));const report=JSON.parse(run(ready()));assert.equal(report.status,'LOCAL_CONFIG_READY');assert.equal(report.remoteOperationsExecuted,false);assert.match(report.accountStatus,/NOT CHECKED/);
});
test('staging checker rejects production targets, reused limiter bindings and embedded secrets',()=>{
 const variants=[()=>{const c=ready();c.vars.ENVIRONMENT='production';return c;},()=>{const c=ready();c.d1_databases[0].database_name='production';return c;},()=>{const c=ready();c.vars.TURNSTILE_HOSTNAME='other.example.invalid';return c;},()=>{const c=ready();c.ratelimits[0].namespace_id='1001';return c;},()=>{const c=ready();c.vars.TURNSTILE_SECRET_KEY='must-not-be-printed';return c;}];
 for(const make of variants)assert.throws(()=>run(make()));
});
