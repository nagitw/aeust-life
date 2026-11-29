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
  const url = `http://127.0.0.1:${server.address().port}/aeust-life/clubs/`;
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal((await page.goto(url)).status(), 200);
    assert.equal(await page.locator('[data-club]').count(), 47);
    assert.equal(await page.locator('.club-contact').count(), 47);
    assert.equal(await page.locator('.club-contact a').count(), 0);
    assert.equal(await page.locator('.club-contact .pending').count(), 47);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    assert.equal(await page.locator('[data-club-count]').getAttribute('aria-live'), 'polite');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator(':focus').getAttribute('href'), '#main');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator(':focus').getAttribute('id'), 'main');
    const category = page.getByRole('combobox', { name: '社團分類' });
    for (const [value, count] of [['系學會', 11], ['運動性', 7], ['服務性', 4], ['技術性', 5], ['其他社團', 20]]) {
      await category.selectOption(value);
      assert.equal(await page.locator('[data-club]:visible').count(), count);
    }
    const search = page.getByRole('searchbox', { name: '社團名稱或關鍵字' });
    await search.fill(' ＩＰＯＷＥＲ  戲劇 ');
    assert.equal(await page.locator('[data-club]:visible').count(), 1);
    assert.equal(await page.locator('[data-club]:visible h3').textContent(), 'iPower社');
    const detail = page.locator('[data-club]:visible summary');
    await detail.focus(); await page.keyboard.press('Enter');
    assert.equal(await page.locator('[data-club]:visible details').getAttribute('open'), '');
    await category.selectOption('服務性');
    assert.equal(await page.locator('[data-club]:visible').count(), 0);
    assert.equal(await page.locator('[data-club-empty]').isVisible(), true);
    await search.fill('<script>不存在</script>');
    assert.equal(await page.locator('[data-club-count]').textContent(), '共 0 個社團與自治組織');
    await page.getByRole('button', { name: '清除條件' }).focus();
    await page.keyboard.press('Enter');
    assert.equal(await search.inputValue(), '');
    assert.equal(await category.inputValue(), '');
    assert.equal(await page.locator('[data-club]:visible').count(), 47);
    assert.equal(await page.locator('[data-club-empty]').isVisible(), false);
  }
  const noJs = await browser.newContext({ javaScriptEnabled: false });
  const plain = await noJs.newPage();
  await plain.goto(url);
  assert.equal(await plain.locator('[data-club]:visible').count(), 47);
  assert.equal(await plain.locator('form').isVisible(), false);
  await plain.locator('summary').first().click();
  assert.equal(await plain.locator('details').first().getAttribute('open'), '');
  assert.deepEqual(errors, []);
  console.log('Clubs: 47 real records, five categories, combined normalized search, missing contacts, keyboard reset/details/skip-link, 3 viewport sizes and no-JS passed.');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
