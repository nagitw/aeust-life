import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdtemp, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import worker from '../backend/src/index.ts';
import { openLocalDatabase, localLimiter } from './sqlite-adapter.ts';

// Fresh test-only SQLite; never open .env or the developer/production database.
const local = new URL('../.local/', import.meta.url);
await mkdir(local, { recursive: true });
const directory = await mkdtemp(fileURLToPath(new URL('production-test-', local)));
const { db, sqlite } = openLocalDatabase(`${directory}/feedback.sqlite`);
const root = new URL('../frontend/pages-dist/', import.meta.url);
let origin;
const env = { DB: db, ENVIRONMENT: 'local', FEEDBACK_LIMITER: localLimiter(100), GLOBAL_LIMITER: localLimiter(200) };
const securityHeaders = (await readFile(new URL('_headers', root), 'utf8')).split('\n\n')[0].split('\n').slice(1);
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, origin);
    if (url.pathname.startsWith('/api/')) {
      const parts = [];
      for await (const part of req) parts.push(part);
      const result = await worker.fetch(new Request(url, {
        method: req.method, headers: req.headers,
        ...(req.method === 'GET' || req.method === 'HEAD' ? {} : { body: Buffer.concat(parts) }),
      }), { ...env, ALLOWED_ORIGINS: origin });
      res.writeHead(result.status, Object.fromEntries(result.headers));
      res.end(Buffer.from(await result.arrayBuffer()));
      return;
    }
    for (const line of securityHeaders) {
      const colon = line.indexOf(':');
      if (colon > 0) res.setHeader(line.slice(0, colon).trim(), line.slice(colon + 1).trim());
    }
    if (url.pathname === '/') { res.writeHead(302, { Location: '/aeust-life/' }).end(); return; }
    const path = decodeURIComponent(url.pathname);
    const file = new URL(`.${path}${path.endsWith('/') ? 'index.html' : ''}`, root);
    if (!file.href.startsWith(root.href)) { res.writeHead(404).end(); return; }
    let content;
    try { content = await readFile(file); }
    catch { res.statusCode = 404; content = await readFile(new URL('404.html', root)); }
    const mime = res.statusCode === 404 ? 'text/html' : path.endsWith('.js') ? 'text/javascript' : path.endsWith('.css') ? 'text/css' : path.endsWith('.svg') ? 'image/svg+xml' : 'text/html';
    res.setHeader('Content-Type', `${mime}; charset=utf-8`);
    res.end(content);
  } catch { res.writeHead(500).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
origin = `http://127.0.0.1:${server.address().port}`;
try {
  assert.equal((await fetch(origin, { redirect: 'manual' })).status, 302);
  const missing = await fetch(`${origin}/aeust-life/missing-audit-page/`);
  assert.equal(missing.status, 404);
  assert.match(await missing.text(), /id="main"/);
  for (const script of ['test-http.mjs', 'test-browser.mjs', 'test-turnstile-browser.mjs']) {
    await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [fileURLToPath(new URL(script, import.meta.url))], {
        stdio: 'inherit', env: { ...process.env, TEST_ORIGIN: origin },
      });
      child.once('error', reject);
      child.once('exit', code => code === 0 ? resolve() : reject(new Error(`${script}: ${code}`)));
    });
  }
  console.log('Isolated production-artifact HTTP/browser checks passed (local host, not Cloudflare edge).');
} finally {
  await new Promise(resolve => server.close(resolve));
  sqlite.close();
}
