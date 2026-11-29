import assert from 'node:assert/strict';
import { test } from 'node:test';
import { circulationItems, matchesItem, itemPresentation } from '../frontend/src/data/pass-it-on.ts';

test('PassItOn publishes no demonstration inventory as real items', () => {
  assert.deepEqual(circulationItems, []);
});
test('item search combines normalized name/keywords with category', () => {
  assert.equal(matchesItem('TEST 書籍 少量筆記', 'books', { keyword: ' ｔｅｓｔ  筆記 ', category: 'books' }), true);
  assert.equal(matchesItem('TEST 書籍', 'books', { keyword: '書籍', category: 'clothes' }), false);
  assert.equal(matchesItem('TEST 書籍', 'books', { keyword: '書籍 不存在', category: '' }), false);
  assert.equal(matchesItem('TEST 書籍', 'books', { keyword: '　', category: '' }), true);
});
test('missing item fields never imply availability or confirmed condition', () => {
  assert.deepEqual(itemPresentation({ id: 'test-only', category: 'books', name: '' }), {
    name: '物品名稱待確認', description: '物品簡介待補充', condition: '品況待確認', status: '待確認',
  });
  assert.equal(itemPresentation({ id: 'test-only', category: 'books', name: '測試資料', status: '已交換' }).status, '已交換');
});
