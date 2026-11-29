import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
export type DemoUser = 'demo-student-a' | 'demo-student-b' | 'demo-admin';
export interface DemoPrincipal { subject: string; role: 'student' | 'admin'; environment: 'demo-local' }
const users: DemoUser[] = ['demo-student-a','demo-student-b','demo-admin'];
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export class DemoAuth {
  #accounts = new Map<string,{ salt: Buffer; hash: Buffer; principal: DemoPrincipal }>();
  #sessions = new Map<string,{ user: string; expires: number }>();
  #attempts = new Map<string,{ count: number; expires: number }>();
  #audit: { event: string; actor: string }[] = [];
  #clock: () => number;
  #dummySalt = randomBytes(16);
  constructor(environment: string, codes: Record<DemoUser,string>, clock = Date.now) {
    if (environment !== 'demo-local' || Object.keys(codes).length !== users.length) throw new Error('demo_isolation_required');
    this.#clock = clock;
    for (const user of users) {
      const code = codes[user];
      if (typeof code !== 'string' || code.length < 24 || code.length > 128) throw new Error('invalid_demo_credential');
      const salt = randomBytes(16);
      this.#accounts.set(user,{ salt, hash: scryptSync(code,salt,32), principal: { subject: digest('demo-v1:'+user), role: user==='demo-admin'?'admin':'student', environment:'demo-local' } });
    }
  }
  get audit(){ return this.#audit.map(event=>({...event})); }
  #record(event: string, actor: string){ this.#audit.push({event,actor}); if(this.#audit.length>1000)this.#audit.shift(); }
  login(user: string, code: string): string|null {
    if(typeof user!=='string'||typeof code!=='string'||code.length>128)return null;
    const now=this.#clock();
    for(const [key,session] of this.#sessions)if(session.expires<=now)this.#sessions.delete(key);
    const account=this.#accounts.get(user), bucketKey=account?user:'unknown';
    const previous=this.#attempts.get(bucketKey), bucket=previous&&previous.expires>now?previous:{count:0,expires:now+300000};
    if(bucket.count>=5)return null;
    bucket.count++;this.#attempts.set(bucketKey,bucket);
    const candidate=scryptSync(code,account?.salt??this.#dummySalt,32);
    if(!account||!timingSafeEqual(candidate,account.hash)){this.#record('login_denied',digest(bucketKey));return null;}
    if(this.#sessions.size>=100)return null;
    this.#attempts.delete(bucketKey);
    const token=randomBytes(32).toString('base64url');
    this.#sessions.set(digest(token),{user,expires:now+30*60000});
    this.#record('login',account.principal.subject);return token;
  }
  authorize(token: string, role?: 'student'|'admin'): DemoPrincipal|null {
    if(typeof token!=='string'||token.length!==43)return null;
    const session=this.#sessions.get(digest(token));
    if(!session||session.expires<=this.#clock()){if(session)this.#sessions.delete(digest(token));return null;}
    const principal=this.#accounts.get(session.user)?.principal;
    return principal&&(!role||principal.role===role)?{...principal}:null;
  }
  logout(token: string){const principal=this.authorize(token);this.#sessions.delete(digest(token));if(principal)this.#record('logout',principal.subject);}
  deleteAccount(actorToken: string,user: DemoUser): boolean {
    const actor=this.authorize(actorToken,'admin');
    if(!actor||user==='demo-admin'||!this.#accounts.has(user))return false;
    this.#accounts.delete(user);
    for(const [key,session]of this.#sessions)if(session.user===user)this.#sessions.delete(key);
    this.#record('demo_account_deleted',actor.subject);return true;
  }
}
