import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, sep, extname } from 'node:path';
import { chromium } from 'playwright';

// Test the built GitHub Pages paths with the project's real CSP, without an API.
const root = fileURLToPath(new URL('../frontend/dist/', import.meta.url));
const headers = await readFile(resolve(root, '_headers'), 'utf8');
const csp = headers.match(/Content-Security-Policy:\s*(.+)/)[1].trim();
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const server = createServer(async (request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  if (!pathname.startsWith('/aeust-life/')) { response.writeHead(404).end(); return; }
  const relative = pathname.slice('/aeust-life/'.length);
  const file = resolve(root, relative.endsWith('/') || !relative ? `${relative}index.html` : relative);
  if (!file.startsWith(resolve(root) + sep)) { response.writeHead(403).end(); return; }
  try {
    const content = await readFile(file);
    response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }).end(content);
  } catch { response.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}/aeust-life/`;
let browser;
try {
  browser = await chromium.launch(process.platform === 'win32' ? { channel: 'msedge' } : {});
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(base + 'food/');
  assert.equal(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content'), csp.replace("frame-ancestors 'none'; ", ''));
  await page.locator('[data-food-guide] form').waitFor({ state: 'visible', timeout: 5000 });
  const allCards = page.locator('[data-food-card]');
  const cards = page.locator('[data-food-card]:visible');
  assert.equal(await cards.count(), 4);
  assert.equal(new Set(await allCards.evaluateAll(nodes => nodes.map(node => node.id))).size, 4);
  const names = await allCards.evaluateAll(nodes => nodes.map(node => node.dataset.name));
  for (const link of await page.locator('.map-link').evaluateAll(nodes => nodes.map(node => ({ href: node.href, rel: node.rel, name: node.closest('article').dataset.name })))) {
    const url = new URL(link.href);
    assert.equal(url.origin, 'https://www.google.com');
    assert.equal(url.pathname, '/maps/search/');
    assert.equal(url.searchParams.get('api'), '1');
    assert.ok(url.searchParams.get('query').includes(link.name));
    assert.ok(url.searchParams.get('query').includes('亞東科技大學'));
    assert.match(link.rel, /noopener/);
  }
  const keyword = page.getByLabel('店名或關鍵字搜尋');
  const category = page.getByLabel('餐飲類型', { exact: true });
  const location = page.getByLabel('位置', { exact: true });
  const random = page.getByRole('button', { name: '幫我決定！' });
  const result = page.locator('[data-recommendation]');
  const reset = page.getByRole('button', { name: '清除條件' });
  assert.equal(await page.locator('[data-food-guide] img').count(), 0);
  assert.equal(await allCards.getByText('價格待確認，請以店家公告為準。', { exact: true }).count(), 4);
  assert.equal(await allCards.getByText('餐點特色待確認，請參考店家公告。', { exact: true }).count(), 3);
  for (const [value, count] of [['早餐／早午餐', 1], ['午餐／晚餐', 0], ['飲料／咖啡', 2], ['義式／簡餐', 1], ['小吃／其他', 0]]) {
    assert.match(await category.locator(`option[value="${value}"]`).textContent(), new RegExp(String(count)));
  }
  await keyword.focus();
  await keyword.pressSequentially('APPLE');
  assert.equal(await cards.count(), 1, 'keyboard search');
  await reset.focus();
  await reset.press('Enter');
  assert.equal(await cards.count(), 4, 'keyboard reset');
  await keyword.fill('亞東 蛋餅');
  await category.selectOption('早餐／早午餐');
  await location.selectOption('後門');
  assert.equal(await cards.count(), 1, 'multiple recorded keywords intersect with filters');
  await keyword.fill('南雅南路 16號');
  assert.equal(await cards.count(), 1, 'recorded address search');
  await reset.click();
  await keyword.fill('路易莎');
  assert.equal(await cards.count(), 0, 'unconfirmed leads excluded');
  await random.click();
  assert.equal(await result.locator('a').count(), 0, 'unconfirmed leads never recommended');
  await reset.click();
  await keyword.fill('ａｐｐｌｅ２０３');
  assert.equal(await cards.count(), 1, 'full-width, case-insensitive English search');
  await category.selectOption('早餐／早午餐');
  await location.selectOption('後門');
  await random.click();
  assert.equal(await result.locator('a').textContent(), 'APPLE 203 亞東店');
  await category.selectOption('飲料／咖啡');
  assert.equal(await cards.count(), 0, 'filters intersect');
  assert.equal(await result.locator('a').count(), 0, 'stale recommendation cleared');
  await random.click();
  assert.match(await result.textContent(), /沒有符合條件/);
  assert.equal(await page.locator('[data-empty]').isVisible(), true);
  await reset.click();
  assert.equal(await cards.count(), 4);
  await keyword.fill('亞東');
  assert.equal(await cards.count(), 4, 'Chinese search');
  await keyword.fill('<script>不存在</script>');
  assert.equal(await cards.count(), 0);
  await reset.click();
  for (const value of ['早餐／早午餐', '午餐／晚餐', '飲料／咖啡', '義式／簡餐', '小吃／其他']) {
    await category.selectOption(value);
    assert.ok((await cards.evaluateAll(nodes => nodes.map(node => node.dataset.category))).every(item => item === value));
  }
  await reset.click();
  for (const value of ['前門', '後門', '位置待確認']) {
    await location.selectOption(value);
    assert.ok((await cards.evaluateAll(nodes => nodes.map(node => node.dataset.location))).every(item => item === value));
  }
  await reset.click();
  await category.selectOption('飲料／咖啡');
  // Deterministically exercise both ends of the selection pool.
  for (const sample of [0, 0.999999]) {
    await page.evaluate(value => { Math.random = () => value; }, sample);
    await random.click();
    const chosen = await result.locator('a').textContent();
    assert.ok(names.includes(chosen));
    const target = await result.locator('a').getAttribute('href');
    const selectedCard = page.locator(`[id="${target.slice(1)}"]`);
    assert.equal(await selectedCard.isVisible(), true);
    assert.equal(await selectedCard.getAttribute('data-category'), '飲料／咖啡');
  }
  for (const width of [320, 360, 768, 1440]) {
    await page.setViewportSize({ width, height: 960 });
    for (const route of ['food/', 'clubs/', 'hangouts/', 'housing/', 'marketplace/']) {
      assert.equal((await page.goto(base + route)).status(), 200);
      assert.equal(await page.locator('h1').count(), 1);
      if (route === 'food/') {
        await page.locator('.pending-list summary').click();
        for (const summary of await page.locator('.food-card summary').all()) await summary.click();
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${route} ${width}px overflow`);
    }
  }
  const noJs = await browser.newContext({ javaScriptEnabled: false });
  const fallback = await noJs.newPage();
  await fallback.goto(base + 'food/');
  assert.equal(await fallback.locator('[data-food-card]:visible').count(), 4);
  assert.equal(await fallback.locator('.food-filters').isVisible(), false);
  assert.equal(await fallback.locator('[data-decide]').isVisible(), false);
  await fallback.locator('.food-card summary').first().click();
  assert.equal(await fallback.locator('.food-card details').first().getAttribute('open'), '');
  await fallback.locator('.pending-list summary').focus();
  await fallback.locator('.pending-list summary').press('Enter');
  assert.equal(await fallback.locator('.pending-list').getAttribute('open'), '');
  assert.deepEqual(errors, [], 'browser JS, console and CSP errors');
  console.log('Food V2: cards, missing data, category counts, keyword intersections, lead exclusion, keyboard, empty/reset, random selection, 20 responsive route checks, no-JS and CSP passed.');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
