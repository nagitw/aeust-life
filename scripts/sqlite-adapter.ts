import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import type { FeedbackDatabase,RateLimiter } from '../backend/src/types.ts';
export function openLocalDatabase(filename=':memory:'){
 const sqlite=new DatabaseSync(filename);sqlite.exec('PRAGMA foreign_keys=ON');
 for(const migration of ['0001_feedback.sql','0002_pilot_governance.sql'])sqlite.exec(readFileSync(new URL('../database/migrations/'+migration,import.meta.url),'utf8'));
 type Result={success:boolean;meta:{changes:number}};
 const runners=new WeakMap<object,()=>Result>();
 const db={
  prepare(sql:string){const statement=sqlite.prepare(sql);let parameters:(string|number|null)[]=[];
   const run=()=>({success:true,meta:{changes:Number(statement.run(...parameters).changes)}});
   const wrapped={bind(...values:(string|number|null)[]){parameters=values;return this;},async run(){return run();},async first<T=Record<string,unknown>>(){return (statement.get(...parameters)??null) as T|null;},async all<T=Record<string,unknown>>(){return {results:statement.all(...parameters) as T[]};}};
   runners.set(wrapped,run);return wrapped;
  },
  async batch(statements:object[]){sqlite.exec('BEGIN IMMEDIATE');try{const result=statements.map(statement=>{const run=runners.get(statement);if(!run)throw new Error('unknown_statement');return run();});sqlite.exec('COMMIT');return result;}catch(error){sqlite.exec('ROLLBACK');throw error;}},
 };
 return {sqlite,db:db satisfies FeedbackDatabase};
}
export function localLimiter(max:number,period=60000,clock=Date.now):RateLimiter{
 const buckets=new Map<string,{count:number;expires:number}>();return {async limit({key}){const now=clock();for(const [entry,bucket]of buckets)if(bucket.expires<=now)buckets.delete(entry);const bucket=buckets.get(key)??{count:0,expires:now+period};bucket.count++;buckets.set(key,bucket);return {success:bucket.count<=max};}};
}
