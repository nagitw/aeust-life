import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const root = new URL('../frontend/dist/', import.meta.url);
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (!path.startsWith('/aeust-life/')) { res.writeHead(404).end(); return; }
  const relative = path.slice('/aeust-life/'.length);
  try {
    const file = new URL(relative + (path.endsWith('/') ? 'index.html' : ''), root);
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
  await page.clock.install({ time: new Date('2026-10-26T04:00:00Z') });
  page.on('pageerror', error => errors.push(error.message));
  const base = `http://127.0.0.1:${server.address().port}/aeust-life/`;
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal((await page.goto(base + 'events/')).status(), 200);
    assert.equal(await page.locator('h1').textContent(), '你缺想跟你一起瘋的人嗎？');
    assert.equal(await page.locator('[data-event-empty]').isVisible(), true);
    assert.equal(await page.locator('[data-event]').count(), 0);
    await page.getByRole('searchbox', { name: '活動名稱搜尋' }).fill('不存在');
    assert.equal(await page.locator('[data-empty-title]').textContent(), '找不到符合搜尋與篩選的活動');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.locator('[name="organizer"]').selectOption('系學會');
    assert.equal(await page.locator('[name="department"]').isVisible(), true);
    await page.locator('[name="type"]').selectOption('茶會');
    await page.getByRole('button', { name: '清除篩選' }).click();
    assert.equal(await page.locator('[name="type"]').inputValue(), '');
    assert.equal(await page.locator('[name="search"]').inputValue(), '');
    assert.equal(await page.locator('[name="department"]').isVisible(), false);
    assert.equal(await page.locator('[data-event-count]').textContent(), '共 0 場活動');
  }
  // Test-only HTML fixtures intercept the local response; production data stays empty.
  // Names and example.invalid links below must never be published as real events.
  await page.route('**/aeust-life/events/', async route => {
    const response = await route.fetch();
    const html = await response.text();
    const fixture = (name, date, organizer, type, status = '報名中') => `<article data-event data-name="${name}" data-date="${date}" data-organizer="${organizer}" data-department="" data-type="${type}" data-registration="${status}"><h3>${name}</h3><span data-event-status>${status}</span><a data-event-registration href="https://example.invalid/test-only">報名</a></article>`;
    const cards = fixture('TEST-old', '2026-10-25', '學校', '茶會')
      + fixture('TEST-later', '2026-11-02', '社團', '競賽')
      + fixture('TEST-today', '2026-10-26', '學校', '茶會')
      + fixture('TEST-unknown', '', '社團', '其他');
    await route.fulfill({ response, body: html.replace(/(<div\b[^>]*class="event-grid"[^>]*>)/, `$1${cards}`) });
  });
  await page.goto(base + 'events/');
  assert.deepEqual(await page.locator('[data-event]').evaluateAll(cards => cards.map(card => card.dataset.name)), ['TEST-today', 'TEST-later', 'TEST-unknown', 'TEST-old']);
  assert.equal(await page.locator('[data-name="TEST-old"] [data-event-status]').textContent(), '已結束');
  assert.equal(await page.locator('[data-name="TEST-old"] [data-event-registration]').isVisible(), false);
  await page.getByRole('searchbox', { name: '活動名稱搜尋' }).fill('  test-today ');
  await page.locator('[name="organizer"]').selectOption('學校');
  await page.locator('[name="type"]').selectOption('茶會');
  assert.equal(await page.locator('[data-event-count]').textContent(), '共 1 場活動');
  await page.locator('[name="type"]').selectOption('競賽');
  assert.equal(await page.locator('[data-event-empty]').isVisible(), true);
  assert.equal(await page.locator('[data-event-count]').getAttribute('aria-live'), 'polite');
  await page.getByRole('button', { name: '清除篩選' }).focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('[data-event-count]').textContent(), '共 4 場活動');
  assert.equal(await page.locator('[name="search"]').inputValue(), '');
  // Updating a stale static build must expire yesterday's signup link too.
  await page.clock.setSystemTime(new Date('2026-10-27T04:00:00Z'));
  await page.locator('[name="search"]').fill('today');
  assert.equal(await page.locator('[data-name="TEST-today"] [data-event-status]').textContent(), '已結束');
  assert.equal(await page.locator('[data-name="TEST-today"] [data-event-registration]').isVisible(), false);
  const noJs = await browser.newContext({ javaScriptEnabled: false });
  const plain = await noJs.newPage();
  await plain.goto(base + 'events/');
  assert.equal(await plain.locator('[data-event-empty]').isVisible(), true);
  assert.equal(await plain.locator('form').isVisible(), false);
  assert.deepEqual(errors, []);
  console.log('Events browser: 3 viewport sizes, combined search/filters, date sorting/expiry, keyboard reset, live count, no-JS and no page errors passed.');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
