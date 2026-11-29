import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const origin = process.env.TEST_ORIGIN ?? 'http://127.0.0.1:4321';
const browser = await chromium.launch(process.platform === 'win32' ? { channel: 'msedge' } : {});
try {
  const page = await browser.newPage();
  await page.route('**/aeust-life/feedback/', async route => {
    const response = await route.fetch();
    const html = (await response.text()).replace(/data-turnstile-sitekey="[^"]*"/g, '').replace('id="feedback-form"', 'id="feedback-form" data-turnstile-sitekey="synthetic-browser-key"');
    await route.fulfill({ response, body: html });
  });
  await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', route => route.fulfill({ contentType: 'text/javascript', body: `window.turnstile={render:(selector,options)=>{window.testChallenge=options;return 'synthetic-widget'},reset:()=>{window.testReset=(window.testReset||0)+1}}` }));
  await page.goto(origin + '/aeust-life/feedback/');
  await page.waitForFunction(() => !!window.testChallenge);
  const button = page.locator('#feedback-submit');
  assert.equal(await button.isDisabled(), true);
  await page.locator('#content').fill('隔離瀏覽器測試：請保留我的建議內容。');
  await page.evaluate(() => window.testChallenge.callback('synthetic-proof'));
  assert.equal(await button.isEnabled(), true);
  await page.evaluate(() => window.testChallenge['expired-callback']());
  assert.equal(await button.isDisabled(), true);
  assert.ok(await page.locator('#content').inputValue());
  await page.evaluate(() => window.testChallenge.callback('synthetic-proof'));
  let seen = false;
  await page.route('**/api/feedback', async route => {
    assert.equal(route.request().headers()['x-turnstile-token'], 'synthetic-proof');
    assert.equal(route.request().postData().includes('synthetic-proof'), false);
    seen = true;
    await route.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false}' });
  });
  await button.click();
  await page.locator('#feedback-status.error').waitFor();
  await page.waitForFunction(() => window.testReset === 1);
  assert.equal(seen, true); assert.equal(await button.isDisabled(), true);
  assert.match(await page.locator('#content').inputValue(), /保留/);
  await page.evaluate(() => window.testChallenge.callback('new-proof'));
  assert.equal(await button.isEnabled(), true);
  await page.unroute('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit');
  await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', route => route.abort());
  await page.reload();
  await page.locator('#feedback-status.error').waitFor();
  assert.equal(await button.isDisabled(), true);
  console.log('Turnstile browser lifecycle PASS (synthetic widget/upstream only): gating, expiry, header, failed-write retention, reset and script failure.');
} finally { await browser.close(); }
