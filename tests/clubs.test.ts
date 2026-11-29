import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clubs, clubCategories, matchesClub, confirmedClubContacts } from '../frontend/src/data/clubs.ts';

test('47 clubs have unique names and supported display categories', () => {
  assert.equal(clubs.length, 47);
  assert.equal(new Set(clubs.map(club => club.name)).size, 47);
  assert.ok(clubs.every(club => clubCategories.includes(club.displayCategory)));
});

test('club search combines category with all normalized name and activity terms', () => {
  const text = 'iPower社 戲劇創作 舞台演出 公益服務';
  assert.equal(matchesClub(text, '其他社團', { keyword: ' ＩＰＯＷＥＲ  戲劇 ', category: '其他社團' }), true);
  assert.equal(matchesClub(text, '其他社團', { keyword: '戲劇', category: '服務性' }), false);
  assert.equal(matchesClub(text, '其他社團', { keyword: '戲劇 不存在', category: '' }), false);
  assert.equal(matchesClub(text, '其他社團', { keyword: '   ', category: '' }), true);
  assert.equal(matchesClub(text, '其他社團', { keyword: '<script>', category: '' }), false);
});

test('missing or unverified contact links never become contact actions', () => {
  assert.deepEqual(confirmedClubContacts(undefined), []);
  const verified = { label: '測試用聯絡頁', url: 'https://example.invalid/contact', sourceUrl: 'https://example.invalid/source', verifiedAt: '2026-10-26' };
  assert.deepEqual(confirmedClubContacts([verified]), [verified]);
  for (const patch of [
    { label: ' ' }, { url: '' }, { url: 'javascript:alert(1)' }, { url: 'http://example.invalid' },
    { url: 'https://user:password@example.invalid' }, { url: '//example.invalid' },
    { sourceUrl: '' }, { sourceUrl: 'javascript:alert(1)' },
    { verifiedAt: '' }, { verifiedAt: '2026-02-30' },
  ]) assert.deepEqual(confirmedClubContacts([{ ...verified, ...patch }]), []);
});
