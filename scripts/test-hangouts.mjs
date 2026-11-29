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
  const url = `http://127.0.0.1:${server.address().port}/aeust-life/hangouts/`;
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal((await page.goto(url)).status(), 200);
    assert.equal(await page.locator('h1').count(), 1);
    assert.equal(await page.locator('[data-activity]').count(), 3);
    assert.equal(await page.locator('[data-activity] .demo-label').count(), 3);
    assert.equal(await page.locator('[data-deadline]').count(), 3);
    assert.ok((await page.locator('[data-deadline]').allTextContents()).every(text => text.includes('待確認')));
    assert.ok((await page.locator('[data-participation]').allTextContents()).every(text => text.includes('尚未開放')));
    assert.equal(await page.locator('[data-activity] time').count(), 0);
    assert.equal(await page.locator('[data-activity] a').count(), 0);
    assert.equal(await page.locator('[data-activity] button:disabled').count(), 3);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    await page.keyboard.press('Tab');
    assert.equal(await page.locator(':focus').getAttribute('href'), '#main');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator(':focus').getAttribute('id'), 'main');
    const category = page.getByRole('combobox', { name: '揪團分類' });
    for (const value of ['shopping', 'riding', 'competition']) {
      await category.selectOption(value);
      assert.equal(await page.locator('[data-activity]:visible').count(), 1);
      assert.equal(await page.locator('[data-activity]:visible').getAttribute('data-category'), value);
    }
    await category.selectOption('shopping');
    const search = page.getByRole('searchbox', { name: '揪團名稱或關鍵字' });
    await search.fill(' 宿舍  衛生紙 ');
    assert.equal(await page.locator('[data-activity]:visible').count(), 1);
    assert.equal(await page.locator('[data-activity]:visible h3').textContent(), '宿舍日用品，一起湊一箱');
    await page.locator('[data-activity]:visible summary').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('[data-activity]:visible details').getAttribute('open'), '');
    await category.selectOption('riding');
    assert.equal(await page.locator('[data-empty]').isVisible(), true);
    assert.equal(await page.locator('[data-count]').textContent(), '共 0 筆示範揪團');
    assert.equal(await page.locator('[data-count]').getAttribute('aria-live'), 'polite');
    await search.fill('<script>不存在</script>');
    assert.equal(await page.locator('[data-activity]:visible').count(), 0);
    await page.getByRole('button', { name: '清除條件' }).focus();
    await page.keyboard.press('Enter');
    assert.equal(await search.inputValue(), '');
    assert.equal(await category.inputValue(), '');
    assert.equal(await page.locator('[data-activity]:visible').count(), 3);
    assert.equal(await page.locator('[data-empty]').isVisible(), false);
    await search.fill('　');
    assert.equal(await page.locator('[data-activity]:visible').count(), 3);
  }
  const noJs = await browser.newContext({ javaScriptEnabled: false });
  const plain = await noJs.newPage();
  await plain.goto(url);
  assert.equal(await plain.locator('[data-activity]:visible').count(), 3);
  assert.equal(await plain.locator('form').isVisible(), false);
  await plain.locator('summary').first().click();
  assert.equal(await plain.locator('details').first().getAttribute('open'), '');
  assert.equal(await plain.locator('.join:disabled').count(), 3);
  assert.deepEqual(errors, []);
  console.log('Hangouts: existing 3 demos, combined name/keyword/category filters, missing deadline/participation, no contact actions, keyboard reset/details, 3 viewport sizes and no-JS passed.');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
