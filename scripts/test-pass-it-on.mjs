import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
const root = new URL('../frontend/dist/', import.meta.url);
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (!path.startsWith('/aeust-life/')) { res.writeHead(404).end(); return; }
  try {
    const file = new URL(path.slice('/aeust-life/'.length) + (path.endsWith('/') ? 'index.html' : ''), root);
    if (!file.href.startsWith(root.href)) { res.writeHead(404).end(); return; }
    const content = await readFile(file);
    res.setHeader('Content-Type', path.endsWith('.js') ? 'text/javascript' : path.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8');
    res.end(content);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
let browser;
try {
  browser = await chromium.launch(process.platform === 'win32' ? { channel: 'msedge' } : {});
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const url = `http://127.0.0.1:${server.address().port}/aeust-life/marketplace/`;
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal((await page.goto(url)).status(), 200);
    assert.equal(await page.locator('h1').count(), 1);
    assert.equal(await page.locator('[data-item]').count(), 0);
    assert.equal(await page.locator('[data-item-empty]').isVisible(), true);
    assert.equal(await page.getByRole('button', { name: '提供物品（籌備中）' }).isDisabled(), true);
    assert.equal(await page.locator('main input').count(), 1);
    assert.equal(await page.locator('main input').getAttribute('name'), 'keyword');
    assert.equal(await page.locator('main a[href^="http"], main a[href^="mailto:"], main a[href^="tel:"]').count(), 0);
    assert.equal(await page.locator('.steps li').count(), 3);
    assert.match(await page.locator('.price-note').textContent(), /規劃/);
    assert.match(await page.locator('.demo-notice').textContent(), /尚未確認.*正式合作/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    await page.keyboard.press('Tab');
    assert.equal(await page.locator(':focus').getAttribute('href'), '#main');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator(':focus').getAttribute('id'), 'main');
    await page.getByRole('searchbox', { name: '物品名稱或關鍵字' }).fill('書籍');
    await page.getByRole('combobox', { name: '物品分類' }).selectOption('books');
    assert.equal(await page.locator('[data-empty-title]').textContent(), '沒有符合條件的物品。');
    assert.equal(await page.locator('[data-item-count]').getAttribute('aria-live'), 'polite');
    await page.getByRole('button', { name: '清除條件' }).focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('[name="keyword"]').inputValue(), '');
    assert.equal(await page.locator('[name="category"]').inputValue(), '');
    assert.equal(await page.locator('[data-empty-title]').textContent(), '目前沒有已確認的物品。');
  }
  // Intercepted local test markup only; no mock items enter production inventory.
  await page.route('**/aeust-life/marketplace/', async route => {
    const response = await route.fetch();
    const html = await response.text();
    const cards = '<article data-item data-category="books" data-search="TEST Book 筆記"><h3>TEST Book</h3></article><article data-item data-category="clothes" data-search="TEST Shirt 棉質"><h3>TEST Shirt</h3></article>';
    await route.fulfill({ response, body: html.replace(/(<div\b[^>]*class="item-grid"[^>]*>)/, `$1${cards}`) });
  });
  await page.goto(url);
  await page.locator('[name="keyword"]').fill(' ｔｅｓｔ 筆記 ');
  await page.locator('[name="category"]').selectOption('books');
  assert.equal(await page.locator('[data-item]:visible').count(), 1);
  await page.locator('[name="category"]').selectOption('clothes');
  assert.equal(await page.locator('[data-item]:visible').count(), 0);
  assert.equal(await page.locator('[data-item-empty]').isVisible(), true);
  await page.getByRole('button', { name: '清除條件' }).click();
  assert.equal(await page.locator('[data-item]:visible').count(), 2);
  const noJs = await browser.newContext({ javaScriptEnabled: false });
  const plain = await noJs.newPage();
  await plain.goto(url);
  assert.equal(await plain.locator('form').isVisible(), false);
  assert.equal(await plain.locator('[data-item]').count(), 0);
  assert.equal(await plain.locator('[data-item-empty]').isVisible(), true);
  assert.equal(await plain.getByRole('button', { name: '提供物品（籌備中）' }).isDisabled(), true);
  assert.deepEqual(errors, []);
  console.log('PassItOn: empty real inventory, combined search/category, reset, preparation labels, no personal/payment inputs or links, 3 viewports, keyboard and no-JS passed.');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
