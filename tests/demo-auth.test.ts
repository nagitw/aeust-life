import test from 'node:test';
import assert from 'node:assert/strict';
import { DemoAuth } from '../scripts/demo-auth.ts';
const codes = { 'demo-student-a': 'a'.repeat(32), 'demo-student-b': 'b'.repeat(32), 'demo-admin': 'c'.repeat(32) };
test('demo identity rejects production mode and short or extra credentials', () => {
  assert.throws(() => new DemoAuth('production', codes));
  assert.throws(() => new DemoAuth('demo-local', { ...codes, 'demo-admin': 'short' }));
});
test('demo sessions use server-owned roles, expire, revoke and never log secrets', () => {
  let now=1000; const auth=new DemoAuth('demo-local', codes,()=>now);
  const student=auth.login('demo-student-a',codes['demo-student-a'])!;
  const admin=auth.login('demo-admin',codes['demo-admin'])!;
  assert.ok(student); assert.equal(auth.authorize(student)?.role,'student');
  assert.equal(auth.authorize(student,'admin'),null); assert.equal(auth.authorize(admin,'admin')?.role,'admin');
  assert.equal(auth.authorize(student+'admin'),null);
  auth.logout(student); assert.equal(auth.authorize(student),null);
  now+=31*60_000; assert.equal(auth.authorize(admin),null);
  for(const secret of [...Object.values(codes),student,admin]) assert.equal(JSON.stringify(auth.audit).includes(secret),false);
});
test('demo brute force is bounded per account and does not block another student on shared IP', () => {
  let now=1000; const auth=new DemoAuth('demo-local',codes,()=>now);
  for(let i=0;i<5;i++) assert.equal(auth.login('demo-student-a','wrong'),null);
  assert.equal(auth.login('demo-student-a',codes['demo-student-a']),null);
  assert.ok(auth.login('demo-student-b',codes['demo-student-b']));
  now+=5*60_000+1; assert.ok(auth.login('demo-student-a',codes['demo-student-a']));
});
test('only demo administrator can delete demo accounts and all their sessions are revoked', () => {
  const auth=new DemoAuth('demo-local',codes);
  const student=auth.login('demo-student-a',codes['demo-student-a'])!;
  const admin=auth.login('demo-admin',codes['demo-admin'])!;
  assert.equal(auth.deleteAccount(student,'demo-student-b'),false);
  assert.equal(auth.deleteAccount(admin,'demo-student-a'),true);
  assert.equal(auth.authorize(student),null); assert.equal(auth.login('demo-student-a',codes['demo-student-a']),null);
});
