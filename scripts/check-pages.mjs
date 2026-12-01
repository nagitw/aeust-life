import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const root = new URL('../frontend/pages-dist/', import.meta.url);
assert.ok(existsSync(new URL('aeust-life/index.html', root)), 'Cloudflare must serve the existing base path');
assert.ok(existsSync(new URL('404.html', root)), 'Root 404 prevents SPA fallback');
assert.match(readFileSync(new URL('_redirects', root), 'utf8'), /^\/ \/aeust-life\/ 302$/m);
const redirects = readFileSync(new URL('_redirects', root), 'utf8').split(/\r?\n/);
for (const route of ['/roadmap', '/roadmap/', '/aeust-life/roadmap', '/aeust-life/roadmap/']) {
  assert.ok(redirects.includes(`${route} /aeust-life/ 301`), `Missing legacy redirect for ${route}`);
}
assert.ok(!existsSync(new URL('aeust-life/roadmap/index.html', root)), 'Cloudflare output must not publish the roadmap page');
assert.match(readFileSync(new URL('_headers', root), 'utf8'), /\/aeust-life\/_astro\/\*/);
for (const file of readdirSync(new URL('aeust-life/', root), { recursive: true }).filter(file => file.endsWith('.html'))) {
  const html = readFileSync(new URL(`aeust-life/${file.replaceAll('\\', '/')}`, root), 'utf8');
  assert.doesNotMatch(html, /href="\/aeust-life\/roadmap\/"|開發進度|BUILDING IN PUBLIC|還在施工|看看我們走到哪了/);
  for (const [, link] of html.matchAll(/(?:href|src)="(\/(?!\/)[^"#?]*)/g)) {
    const target = new URL(`.${decodeURIComponent(link)}`, root);
    assert.ok(target.href.startsWith(root.href));
    assert.ok(existsSync(target) || existsSync(new URL(`${target.href.replace(/\/$/, '')}/index.html`)), `Missing Cloudflare asset: ${link}`);
  }
}
for (const route of ['explore', 'about', 'feedback']) {
  const html = readFileSync(new URL(`aeust-life/${route}/index.html`, root), 'utf8');
  assert.match(html, new RegExp(`href="/aeust-life/${route}/"[^>]*aria-current="page"`), `Active navigation: ${route}`);
}
console.log('Cloudflare artifact: base-path pages/assets, root 404, redirect, cache and active navigation passed.');
