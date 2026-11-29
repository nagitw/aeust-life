import assert from 'node:assert/strict';
import { test } from 'node:test';
import { foodShops, foodPendingCount, foodSearchText, matchesFood } from '../frontend/src/data/food.ts';

test('food cards and recommendation pool remain separate from unresolved leads', () => {
  assert.equal(foodShops.length, 4);
  assert.equal(foodPendingCount, 23);
  assert.equal(new Set(foodShops.map(shop => shop.id)).size, 4);
  assert.ok(foodShops.every(shop => shop.name && shop.address && shop.sources.length));
});

test('food search preserves compact name matching and supports intersecting keywords', () => {
  const apple = foodShops.find(shop => shop.id === 'apple203-yadong')!;
  const text = foodSearchText(apple);
  const match = (keyword: string, category = '', location = '') => matchesFood(text, apple.category, apple.location, { keyword, category, location });
  assert.equal(match('ａｐｐｌｅ２０３'), true);
  assert.equal(match(' 亞東 蛋餅 ', '早餐／早午餐', '後門'), true);
  assert.equal(match('南雅南路 16號'), true);
  assert.equal(match('蛋餅', '飲料／咖啡', '後門'), false);
  assert.equal(match('蛋餅', '早餐／早午餐', '前門'), false);
  assert.equal(match('蛋餅 不存在'), false);
  assert.equal(match('　'), true);
  assert.equal(match('<script>'), false);
});

test('pending lead names and missing prices never become confirmed search results', () => {
  for (const keyword of ['DCTET', '路易莎', '評價五星']) {
    assert.equal(foodShops.filter(shop => matchesFood(foodSearchText(shop), shop.category, shop.location, { keyword, category: '', location: '' })).length, 0);
  }
  assert.equal(foodShops.filter(shop => shop.price).length, 0);
});
