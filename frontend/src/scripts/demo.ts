type ChallengeOptions={sitekey:string;action:string;size:string;theme:string;callback:(token:string)=>void;'expired-callback':()=>void;'error-callback':()=>void};
type ChallengeApi={render:(container:string,options:ChallengeOptions)=>string;reset:(widget:string)=>void;remove:(widget:string)=>void};
type RecordRow={id:string;type:string;content:string;created_at:string};
export function setupDemo(){
 const root=document.querySelector<HTMLElement>('[data-demo-sitekey]');if(!root)return;
 const byId=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
 const status=byId<HTMLParagraphElement>('demo-status'),login=byId<HTMLFormElement>('demo-login'),app=byId<HTMLDivElement>('demo-app'),admin=byId<HTMLElement>('demo-admin');
 const code=byId<HTMLInputElement>('demo-code'),username=byId<HTMLSelectElement>('demo-username'),loginButton=byId<HTMLButtonElement>('demo-login-submit'),selected=byId<HTMLSelectElement>('demo-selected');
 const sitekey=root.dataset.demoSitekey;let csrf='',pending=false,loginToken='',writeToken='',loginWidget:string|undefined,writeWidget:string|undefined,loginTheme:string|undefined,writeTheme:string|undefined,api:ChallengeApi|undefined,records:RecordRow[]=[];
 const tell=(message:string,error=false)=>{status.textContent=message;status.className='form-status '+(error?'error':'success');};
 function buttons(){loginButton.disabled=pending||!loginToken;byId<HTMLButtonElement>('demo-create').disabled=pending||!writeToken;for(const id of ['demo-update','demo-delete'])byId<HTMLButtonElement>(id).disabled=pending||!writeToken||!selected.value;}
 function challenge(kind:'login'|'write',replace=false){
  if(!api||!sitekey)return;
  const currentTheme=document.documentElement.dataset.theme==='dark'?'dark':'light';
  const currentWidget=kind==='login'?loginWidget:writeWidget;
  const widgetTheme=kind==='login'?loginTheme:writeTheme;
  if(currentWidget!==undefined&&!replace&&widgetTheme===currentTheme)return;
  if(currentWidget!==undefined){api.remove(currentWidget);if(kind==='login'){loginWidget=undefined;loginTheme=undefined;loginToken='';}else{writeWidget=undefined;writeTheme=undefined;writeToken='';}}
  const container=kind==='login'?'#demo-login-challenge':'#demo-write-challenge';
  const clear=()=>{if(kind==='login')loginToken='';else writeToken='';buttons();};
  const widget=api.render(container,{sitekey,action:kind==='login'?'demo-login':'feedback',size:(document.querySelector(container)?.clientWidth??0)<300?'compact':'flexible',theme:currentTheme,callback:(token)=>{if(kind==='login')loginToken=token;else writeToken=token;buttons();},'expired-callback':clear,'error-callback':()=>{clear();tell('安全驗證尚未完成，請重試。',true);}});
  if(kind==='login'){loginWidget=widget;loginTheme=currentTheme;}else{writeWidget=widget;writeTheme=currentTheme;}
 }
 function reset(kind:'login'|'write'){if(kind==='login')loginToken='';else writeToken='';const widget=kind==='login'?loginWidget:writeWidget;const widgetTheme=kind==='login'?loginTheme:writeTheme;const currentTheme=document.documentElement.dataset.theme==='dark'?'dark':'light';if(api&&widget!==undefined&&widgetTheme!==currentTheme)challenge(kind,true);else if(api&&widget!==undefined)api.reset(widget);buttons();}
 window.addEventListener('aeust-theme-change',()=>{if(pending)return;if(loginWidget!==undefined)challenge('login');if(writeWidget!==undefined)challenge('write');});
 async function request(path:string,method='GET',body?:unknown,proof=''){
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),15000);
  try{
   const response=await fetch('/api/demo'+path,{method,credentials:'same-origin',signal:controller.signal,headers:{'Content-Type':'application/json',...(csrf?{'X-Demo-CSRF':csrf}:{}),...(proof?{'X-Turnstile-Token':proof}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
   const data=await response.json() as {ok?:boolean;message?:string;csrf?:string;role?:string;username?:string;records?:RecordRow[];id?:string};
   if(!response.ok||data.ok!==true)throw new Error(response.status===429?'操作頻率過高，請等一分鐘後重試。':data.message??'無法完成操作，請重新驗證後再試。');return data;
  }finally{clearTimeout(timer);}
 }
 async function readRecords(){const data=await request('/records');records=data.records??[];const list=byId<HTMLUListElement>('demo-records');list.replaceChildren();const old=selected.value;selected.replaceChildren(new Option('尚未選取',''));
  for(const record of records){selected.add(new Option(record.content.slice(0,45),record.id));const item=document.createElement('li');const content=document.createElement('p');content.textContent=record.content;const meta=document.createElement('p');meta.className='small-note';meta.textContent=record.id+' · '+record.created_at;item.append(content,meta);list.append(item);}
  if(!records.length){const item=document.createElement('li');item.textContent='尚無展示資料，請先新增一筆合成內容。';list.append(item);}
  if(records.some(record=>record.id===old))selected.value=old;buttons();
 }
 async function session(){const data=await request('/session');csrf=data.csrf??'';login.hidden=true;app.hidden=false;admin.hidden=data.role!=='admin';byId<HTMLParagraphElement>('demo-identity').textContent=`${data.username} · ${data.role==='admin'?'展示管理員':'展示學生'}`;challenge('write');await readRecords();}
 login.addEventListener('submit',event=>{event.preventDefault();if(pending||!loginToken)return;void(async()=>{pending=true;buttons();try{await request('/login','POST',{username:username.value,code:code.value},loginToken);await session();tell('已登入獨立展示帳號。');}catch(error){tell(error instanceof Error?error.message:'登入失敗。',true);}finally{code.value='';pending=false;reset('login');}})();});
 byId<HTMLFormElement>('demo-record-form').addEventListener('submit',event=>event.preventDefault());
 selected.addEventListener('change',()=>{const record=records.find(record=>record.id===selected.value);if(record){byId<HTMLTextAreaElement>('demo-content').value=record.content;byId<HTMLSelectElement>('demo-type').value=record.type;}buttons();});
 for(const [id,method]of [['demo-create','POST'],['demo-update','PATCH'],['demo-delete','DELETE']]as const){byId<HTMLButtonElement>(id).addEventListener('click',()=>{if(pending||!writeToken||(method!=='POST'&&!selected.value))return;void(async()=>{pending=true;buttons();try{await request('/records'+(method==='POST'?'':'/'+encodeURIComponent(selected.value)),method,method==='DELETE'?undefined:{type:byId<HTMLSelectElement>('demo-type').value,content:byId<HTMLTextAreaElement>('demo-content').value},writeToken);await readRecords();tell('Staging D1 操作已由伺服器確認。');}catch(error){tell(error instanceof Error?error.message:'操作失敗，內容已保留。',true);}finally{pending=false;reset('write');}})();});}
 byId<HTMLButtonElement>('demo-refresh').addEventListener('click',()=>void readRecords().catch(error=>tell(error instanceof Error?error.message:'讀取失敗。',true)));
 byId<HTMLButtonElement>('demo-logout').addEventListener('click',()=>{if(pending)return;void(async()=>{pending=true;buttons();try{await request('/logout','POST',{});csrf='';app.hidden=true;login.hidden=false;challenge('login');tell('已登出，伺服器 Session 已撤銷。');}catch(error){tell(error instanceof Error?error.message:'登出未確認，請重試。',true);}finally{pending=false;buttons();}})();});
 byId<HTMLButtonElement>('demo-audit-refresh').addEventListener('click',()=>void(async()=>{try{const data=await request('/admin/audit');const list=byId<HTMLUListElement>('demo-audit');list.replaceChildren();for(const row of data.records??[]){const item=document.createElement('li');item.textContent=JSON.stringify(row);list.append(item);}if(!list.children.length)list.textContent='尚無刪除稽核記錄。';}catch(error){tell(error instanceof Error?error.message:'管理權限驗證失敗。',true);}})());
 if(!sitekey){tell('展示安全驗證尚未完成設定，無法登入。',true);return;}
 const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;script.defer=true;script.addEventListener('load',()=>{api=(window as Window&{turnstile?:ChallengeApi}).turnstile;if(!api){tell('無法載入安全驗證。',true);return;}if(app.hidden)challenge('login');else challenge('write');});script.addEventListener('error',()=>tell('無法連線至安全驗證，沒有送出登入或資料。',true));document.head.append(script);
 void session().catch(()=>{csrf='';app.hidden=true;login.hidden=false;challenge('login');});
}
