import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Start npm run dev and the local API first; API calls use the local adapter for Astro dev.
const origin = process.env.TEST_ORIGIN ?? 'http://localhost:4321';
const base = origin + '/aeust-life';
const testApiOrigin = process.env.TEST_API_ORIGIN ?? (new URL(origin).port === '4321' ? 'http://127.0.0.1:8787' : undefined);
const browser = await chromium.launch(process.platform === 'win32' ? { channel: 'msedge' } : {});
const screenshots = new URL('../.local/screenshots/', import.meta.url);
mkdirSync(screenshots, { recursive: true });
try {
  const context = await browser.newContext({ colorScheme: 'light' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  if (testApiOrigin) {
    await page.route('**/api/feedback', async route => {
      const request = route.request();
      const response = await fetch(`${testApiOrigin}/api/feedback`, {
        method: request.method(),
        headers: {
          Origin: request.headers().origin ?? origin,
          'Content-Type': request.headers()['content-type'] ?? 'application/json',
        },
        body: request.postData(),
      });
      await route.fulfill({
        status: response.status,
        headers: { 'Content-Type': response.headers.get('Content-Type') ?? 'application/json' },
        body: await response.text(),
      });
    });
  }
  await page.goto(base + '/');
  const theme = page.locator('#theme-select');
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
  assert.equal(await theme.inputValue(), 'system');
  await theme.selectOption('dark');
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  assert.equal(await page.evaluate(() => localStorage.getItem('aeust-life-theme')), 'dark');
  await page.goto(base + '/about/');
  assert.equal(await page.locator('#theme-select').inputValue(), 'dark');
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  await page.locator('#theme-select').selectOption('system');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
  await page.locator('#theme-select').selectOption('light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForTimeout(100);
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
  await page.goto(base + '/feedback/');
  assert.equal(await page.locator('#theme-select').inputValue(), 'light');
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 960 });
    for (const route of ['/', '/explore/', '/events/', '/clubs/', '/hangouts/', '/food/', '/marketplace/', '/about/', '/feedback/']) {
      const res = await page.goto(base + route);
      assert.equal(res.status(), 200, route);
      assert.equal(await page.locator('main h1').count(), 1, route);
      assert.equal(await page.locator('.header-inner nav > a').count(), 3, `${width}px ${route} navigation links`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      assert.equal(overflow, false, `${width}px ${route} horizontal overflow`);
    }
    await page.goto(base + '/');
    await page.screenshot({ path: fileURLToPath(new URL(`home-${width}.png`, screenshots)), fullPage: true });
  }
  assert.equal((await page.goto(base + '/roadmap/')).status(), 404, 'Retired roadmap route must not be served');
  for (const width of [360, 768, 1440]) {
    await page.goto(base + '/');
    await page.setViewportSize({ width, height: 960 });
    await page.goto(base + '/marketplace/#items');
    await page.waitForFunction(() => {
      const target = document.querySelector('#items');
      const header = document.querySelector('.site-header');
      if (!target || !header) return false;
      const targetTop = target.getBoundingClientRect().top;
      const headerBottom = header.getBoundingClientRect().bottom;
      return targetTop >= headerBottom && targetTop <= headerBottom + 64;
    }).catch(async cause => {
      const position = await page.evaluate(() => ({
        hash: location.hash,
        targetTop: document.querySelector('#items')?.getBoundingClientRect().top,
        headerBottom: document.querySelector('.site-header')?.getBoundingClientRect().bottom,
      }));
      throw new Error(`Anchor is obscured at ${width}px: ${JSON.stringify(position)}`, { cause });
    });
  }
  await page.goto(base + '/feedback/');
  await page.locator('#content').fill('短');
  await page.locator('#feedback-submit').click();
  assert.equal(await page.locator('#content').getAttribute('aria-invalid'), 'true');
  assert.equal(await page.locator('#content').inputValue(), '短');
  await page.locator('#content').fill('瀏覽器整合測試：希望課表之外有更多交流機會。');
  await page.locator('#feedback-submit').click();
  await page.locator('#feedback-status.success').waitFor();
  assert.equal(await page.locator('#content').inputValue(), '');
  await page.route('**/api/feedback', route => route.abort());
  const retained = '離線測試：這段文字應在送出失敗後保留下來。';
  await page.locator('#content').fill(retained);
  await page.locator('#feedback-submit').click();
  await page.locator('#feedback-status.error').waitFor();
  assert.equal(await page.locator('#content').inputValue(), retained);
  await page.unroute('**/api/feedback');
  for (const status of [429, 503]) {
    await page.route('**/api/feedback', route => route.fulfill({ status, contentType: 'application/json', body: '{"ok":false}' }));
    await page.locator('#feedback-submit').click();
    await page.locator('#feedback-status.error').waitFor();
    assert.equal(await page.locator('#content').inputValue(), retained);
    assert.equal(await page.locator('#feedback-submit').isEnabled(), true);
    await page.unroute('**/api/feedback');
  }
  await page.goto(base + '/');
  await page.keyboard.press('Tab');
  assert.equal(await page.locator(':focus').textContent(), '跳到主要內容');
  assert.deepEqual(errors, []);
  const noJs = await browser.newContext({ javaScriptEnabled: false });
  const noJsPage = await noJs.newPage();
  await noJsPage.goto(base + '/feedback/');
  assert.equal(await noJsPage.locator('#feedback-submit').isDisabled(), true);
  assert.equal(await noJsPage.locator('#feedback-form').getAttribute('method'), 'post');
  console.log('Browser: theme persistence/system sync, 27 responsive route checks, retired roadmap route, feedback validation/retention, keyboard and no-JS safety passed.');
} finally { await browser.close(); }
