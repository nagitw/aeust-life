import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import worker from '../backend/src/index.ts';
import {openLocalDatabase,localLimiter} from './sqlite-adapter.ts';
const origin='https://aeust-life-staging.pages.dev';
const root=resolve(process.env.DEMO_TEST_ROOT??'.local/phase3/pages/public');
const codes={'demo-student-a':'test-a-'.repeat(8),'demo-student-b':'test-b-'.repeat(8),'demo-admin':'test-c-'.repeat(8)};
const {db,sqlite}=openLocalDatabase();
const env={DB:db,ENVIRONMENT:'staging',ALLOWED_ORIGINS:origin,TURNSTILE_HOSTNAME:'aeust-life-staging.pages.dev',TURNSTILE_SECRET_KEY:'synthetic-local-only',DEMO_ENABLED:'true',DEMO_LOGIN_HASHES:JSON.stringify(Object.fromEntries(Object.entries(codes).map(([user,code])=>[user,createHash('sha256').update(code).digest('hex')]))),DEMO_SESSION_SECRET:'unit-only-'.repeat(8),DEMO_LOGIN_LIMITER:localLimiter(50),FEEDBACK_LIMITER:localLimiter(500),GLOBAL_LIMITER:localLimiter(1000)};
const originalFetch=globalThis.fetch;
globalThis.fetch=async(url,options)=>{if(String(url)!=='https://challenges.cloudflare.com/turnstile/v0/siteverify')throw new Error('Unexpected local-test network request');const body=JSON.parse(String(options.body));return Response.json({success:true,hostname:'aeust-life-staging.pages.dev',action:body.response.startsWith('demo-login:')?'demo-login':'feedback',challenge_ts:new Date().toISOString()});};
const browser=await chromium.launch(process.platform==='win32'?{channel:'msedge'}:{});
try{
 const context=await browser.newContext();
 await context.route('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',route=>route.fulfill({contentType:'text/javascript',body:`let serial=0;const widgets={};window.testChallenges=[];window.turnstile={render(selector,options){const id='unit-'+serial++;widgets[id]=options;window.testChallenges.push(options);queueMicrotask(()=>options.callback(options.action+':'+crypto.randomUUID()));return id},reset(id){queueMicrotask(()=>widgets[id].callback(widgets[id].action+':'+crypto.randomUUID()))},remove(id){delete widgets[id]}};`}));
 await context.route(origin+'/**',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.pathname.startsWith('/api/')){
   const headers=await request.allHeaders();headers['cf-connecting-ip']='192.0.2.50';
   const response=await worker.fetch(new Request(request.url(),{method:request.method(),headers,...(request.postDataBuffer()?{body:request.postDataBuffer()}: {})}),env);
   console.log(JSON.stringify({scope:'LOCAL_SYNTHETIC_UI',path:url.pathname,status:response.status}));
   await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});return;
  }
  const file=resolve(root,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
  if(!file.startsWith(root+sep)){await route.fulfill({status:404,body:'missing'});return;}
  try{await route.fulfill({status:200,contentType:({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'})[extname(file)]??'application/octet-stream',body:await readFile(file)});}catch{await route.fulfill({status:404,body:'missing'});}
 });
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/aeust-life/demo/');await page.waitForFunction(()=>window.testChallenges?.length===1);assert.equal(await page.evaluate(()=>window.testChallenges[0].theme),'light');await page.locator('#theme-select').selectOption('dark');await page.waitForFunction(()=>window.testChallenges?.length===2);assert.equal(await page.evaluate(()=>window.testChallenges[1].theme),'dark');await page.locator('#demo-code').fill(codes['demo-student-a']);await page.locator('#demo-login-submit').click();await page.locator('#demo-app').waitFor({state:'visible'});
 await page.waitForFunction(()=>window.testChallenges?.length===3);assert.equal(await page.evaluate(()=>window.testChallenges[2].theme),'dark');await page.locator('#theme-select').selectOption('light');await page.waitForFunction(()=>window.testChallenges?.length===5);assert.equal(await page.evaluate(()=>window.testChallenges[4].theme),'light');
 await page.locator('#demo-create').click();await page.waitForFunction(()=>document.querySelectorAll('#demo-selected option').length===2);
 await page.locator('#demo-selected').selectOption({index:1});await page.locator('#demo-content').fill('[DEMO-SYNTHETIC] 本機瀏覽器互動更新測試。');await page.locator('#demo-update').click();await page.waitForFunction(()=>document.querySelector('#demo-records')?.textContent?.includes('本機瀏覽器互動更新測試'));
 await page.reload();await page.locator('#demo-app').waitFor({state:'visible'});assert.match(await page.locator('#demo-records').textContent(),/本機瀏覽器互動更新測試/);
 await page.locator('#demo-selected').selectOption({index:1});await page.locator('#demo-delete').click();await page.waitForFunction(()=>document.querySelectorAll('#demo-selected option').length===1);
 await page.locator('#demo-logout').click();await page.locator('#demo-login').waitFor({state:'visible'});assert.equal(await page.locator('#demo-code').inputValue(),'');
 assert.equal(sqlite.prepare('SELECT count(*) AS n FROM feedback').get().n,0);assert.deepEqual(errors,[]);
 for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:960});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);}
 console.log('LOCAL SYNTHETIC UI PASS: real SQLite, mock widget/Siteverify only; login/cookie/session reload/CRUD/logout, no page errors,4 responsive widths. Not a Cloudflare acceptance result.');
}finally{await browser.close();sqlite.close();globalThis.fetch=originalFetch;}
