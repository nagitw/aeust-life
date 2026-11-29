import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { chromium } from 'playwright';
import { directory } from './check-selfhosted.mjs';

const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = resolve(directory, '.' + path + (path.endsWith('/') ? 'index.html' : ''));
  if (!file.startsWith(directory + sep)) { res.writeHead(404).end(); return; }
  try {
    const body = await readFile(file);
    res.setHeader('Content-Type', path.endsWith('.js') ? 'text/javascript' : path.endsWith('.css') ? 'text/css' : path.endsWith('.svg') ? 'image/svg+xml' : 'text/html; charset=utf-8');
    res.end(body);
  } catch { res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }).end(await readFile(resolve(directory, '404.html'))); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
let browser;
try {
  browser = await chromium.launch(process.platform === 'win32' ? { channel: 'msedge' } : {});
  const page = await browser.newPage();
  const errors = [], api = [], failed = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (new URL(request.url()).pathname.startsWith('/api')) api.push(request.url()); });
  page.on('response', response => { if (response.status() >= 400) failed.push(response.url()); });
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const width of [360, 1440]) {
    await page.setViewportSize({ width, height: 960 });
    for (const route of ['', 'explore/', 'events/', 'clubs/', 'food/', 'marketplace/', 'hangouts/', 'housing/', 'about/', 'roadmap/', 'feedback/']) {
      assert.equal((await page.goto(`${base}/${route}`)).status(), 200);
      assert.equal(await page.locator('h1').count(), 1);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, route);
    }
    assert.equal(await page.locator('form, textarea, #feedback-submit').count(), 0);
    assert.equal(await page.getByText('回饋功能暫不可用', { exact: true }).isVisible(), true);
    assert.equal(await page.locator('a[aria-current="page"]').getAttribute('href'), '/feedback/');
    await page.locator('.brand').click();
    assert.equal(new URL(page.url()).pathname, '/');
  }
  assert.deepEqual(failed, []);
  assert.deepEqual(errors, []);
  assert.deepEqual(api, []);
  assert.equal((await page.goto(`${base}/missing-page/`)).status(), 404);
  await page.getByRole('link', { name: '回到生活入口 ↗' }).click();
  assert.equal(new URL(page.url()).pathname, '/explore/');
  console.log('Self-hosted browser: 22 responsive pages, no resource/page errors or API requests, unavailable feedback, navigation and 404 passed.');
} finally { await browser?.close(); await new Promise(resolve => server.close(resolve)); }
