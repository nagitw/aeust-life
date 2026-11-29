import test from 'node:test';
import assert from 'node:assert/strict';
import proxy from '../deployment/staging/pages-worker.ts';
test('Pages proxy preserves security request and upstream responses; static bypass and failures are safe',async()=>{
 const request=new Request('https://aeust-life-staging.pages.dev/api/demo/session',{headers:{Origin:'https://aeust-life-staging.pages.dev',Cookie:'__Host-aeust-demo=synthetic'}});
 let seen=false;const response=await proxy.fetch(request,{API:{async fetch(input:Request){assert.equal(input,request);seen=true;return new Response('limited',{status:429,headers:{'Retry-After':'60'}});}},ASSETS:{async fetch(){throw new Error('must not serve API as static');}}});
 assert.equal(seen,true);assert.equal(response.status,429);assert.equal(response.headers.get('Retry-After'),'60');
 const denied=await proxy.fetch(request,{ASSETS:{async fetch(){return new Response('asset');}}});assert.equal(denied.status,503);
 const broken=await proxy.fetch(request,{API:{async fetch(){throw new Error('SECRET_UPSTREAM');}},ASSETS:{async fetch(){return new Response('asset');}}});assert.equal(broken.status,503);assert.equal((await broken.text()).includes('SECRET'),false);
 const staticResponse=await proxy.fetch(new Request('https://aeust-life-staging.pages.dev/aeust-life/'),{ASSETS:{async fetch(){return new Response('static');}}});assert.equal(await staticResponse.text(),'static');
});
