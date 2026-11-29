import AxeBuilder from '@axe-core/playwright';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';

// Synthetic local artifact capture only; never connects to a deployed service.
const root = resolve(process.argv[2] ?? 'frontend/pages-dist/aeust-life');
const label = process.argv[3] ?? 'pilot';
const colorScheme = process.env.VISUAL_COLOR_SCHEME === 'dark' ? 'dark' : 'light';
if (!/^[a-z0-9-]+$/.test(label)) throw new Error('Invalid capture label');
const output = resolve('.local/release-ui', label);
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (!path.startsWith('/aeust-life/')) { res.writeHead(404).end(); return; }
    const file = resolve(root, '.' + path.slice('/aeust-life'.length) + (path.endsWith('/') ? 'index.html' : ''));
    if (!file.startsWith(root + sep)) { res.writeHead(404).end(); return; }
    let data;
    try { data = await readFile(file); }
    catch { res.statusCode = 404; data = Buffer.from('<!doctype html><html lang=zh-Hant><title>Missing route</title><h1>Missing route in this version</h1></html>'); }
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' })[extname(file)] ?? 'application/octet-stream');
    res.end(data);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
let browser;
const results = [];
const accessibility = [];
try {
  browser = await chromium.launch(process.platform === 'win32' ? { channel: 'msedge' } : {});
  const context = await browser.newContext({ reducedMotion: 'reduce', locale: 'zh-TW', timezoneId: 'Asia/Taipei', colorScheme, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  for (const width of (process.env.VISUAL_WIDTHS ? process.env.VISUAL_WIDTHS.split(',').map(Number) : [320,375,390,430,768,1024,1280,1440,1920])) {
    await page.setViewportSize({ width, height: 960 });
    for (const route of ['', 'explore', 'events', 'clubs', 'hangouts', 'food', 'marketplace', 'housing', 'feedback', 'roadmap', 'about']) {
      if (process.env.VISUAL_ROUTES && !process.env.VISUAL_ROUTES.split(',').includes(route || 'home')) continue;
      const response = await page.goto(`http://127.0.0.1:${server.address().port}/aeust-life/${route ? route + '/' : ''}`);
      await page.evaluate(() => document.fonts.ready);
      const layout = await page.evaluate(() => ({
        viewport: innerWidth, document: document.documentElement.scrollWidth,
        overflowing: [...document.querySelectorAll('body *')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1); }).slice(0, 12).map(el => ({ tag: el.tagName, class: el.className, id: el.id })),
      }));
      const screenshot = `${route || 'home'}-${width}.png`;
      const bytes = await page.screenshot({ path: resolve(output, screenshot), fullPage: true, animations: 'disabled' });
      const digest = createHash('sha256').update(bytes).digest('hex');
      if (process.env.VISUAL_A11Y === '1' && [375,1440].includes(width)) {
        if (route === '') await page.keyboard.press('Tab');
        const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        accessibility.push({ route: route || 'home', width, violations: audit.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, targets: v.nodes.map(n => ({ target: n.target, failure: n.failureSummary })) })) });
      }
      results.push({ route: route || 'home', width, status: response.status(), h1: await page.locator('h1').count(), ...layout, screenshot, digest });
    }
  }
  await writeFile(resolve(output, 'report.json'), JSON.stringify({ label, root, colorScheme, browserVersion: browser.version(), errors, results, accessibility }, null, 2));
  const failures = results.filter(r => r.status !== 200 || r.h1 !== 1 || r.document > r.viewport + 1);
  const a11yFailures = accessibility.filter(a => a.violations.length);
  const regressions = [];
  if (process.env.VISUAL_BASELINE_REPORT) {
    const baseline = JSON.parse(await readFile(resolve(process.env.VISUAL_BASELINE_REPORT), 'utf8'));
    if (baseline.colorScheme !== colorScheme || baseline.browserVersion !== browser.version()) throw new Error('Baseline environment mismatch');
    for (const result of results) {
      const prior = baseline.results.find(r => r.route === result.route && r.width === result.width);
      if (!prior || prior.digest !== result.digest) regressions.push({ route: result.route, width: result.width });
    }
  }
  console.log(JSON.stringify({ label, captures: results.length, errors, failures, a11yFailures, regressions }, null, 2));
  if (a11yFailures.length || regressions.length) process.exitCode = 1;
  if (failures.length || errors.length) process.exitCode = 1;
} finally { if (browser) await browser.close(); await new Promise(resolve => server.close(resolve)); }
