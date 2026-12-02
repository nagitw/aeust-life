import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const parent = fileURLToPath(new URL('../frontend/selfhosted-dist/', import.meta.url));
const release = readFileSync(resolve(parent, 'latest.txt'), 'utf8').trim();
assert.match(release, /^build-[A-Za-z0-9_-]+$/);
export const directory = resolve(parent, release);
const files = readdirSync(directory, { recursive: true }).map(file => file.replaceAll('\\', '/'));
const pages = files.filter(file => file.endsWith('.html'));
for (const route of ['', 'about/', 'clubs/', 'events/', 'explore/', 'feedback/', 'food/', 'hangouts/', 'housing/', 'marketplace/']) {
  assert.ok(pages.includes(`${route}index.html`), `Missing ${route}index.html`);
}
assert.ok(!pages.includes('roadmap/index.html'), 'Roadmap must not be a public page');
assert.ok(pages.includes('404.html'));
assert.equal(pages.length, 11);
function checkLink(link, source, css = false) {
  if (/^(?:data:|https?:|mailto:|tel:|\/\/)/i.test(link)) return;
  const sourcePath = source.endsWith('index.html') ? source.slice(0, -10) : source;
  const url = new URL(link.replaceAll('&amp;', '&'), `http://selfhost.test/${sourcePath}`);
  assert.equal(url.origin, 'http://selfhost.test');
  const path = resolve(directory, '.' + decodeURIComponent(url.pathname));
  assert.ok(path.startsWith(directory + sep) || path === directory);
  let target = path;
  try { if (statSync(target).isDirectory()) target = resolve(target, 'index.html'); }
  catch { assert.fail(`Missing ${link} in ${source}`); }
  assert.ok(statSync(target).isFile(), `Missing ${link} in ${source}`);
  if (url.hash && !css) {
    const id = decodeURIComponent(url.hash.slice(1));
    assert.ok(readFileSync(target, 'utf8').includes(`id="${id}"`), `Missing fragment ${link} in ${source}`);
  }
}
for (const file of files.filter(file => /\.(html|css|js)$/.test(file))) {
  const text = readFileSync(resolve(directory, file), 'utf8');
  assert.ok(!text.includes('/aeust-life/'), `GitHub prefix in ${file}`);
  if (file.endsWith('.html')) {
    assert.match(text, /id="main"/);
    assert.match(text, /http-equiv="Content-Security-Policy"/);
    for (const [, link] of text.matchAll(/(?:href|src)="([^"]+)"/g)) checkLink(link, file);
  }
  if (file.endsWith('.css')) for (const [, link] of text.matchAll(/url\(["']?([^"')]+)["']?\)/g)) checkLink(link, file, true);
}
const feedback = readFileSync(resolve(directory, 'feedback/index.html'), 'utf8');
assert.match(feedback, /回饋功能暫不可用/);
assert.doesNotMatch(feedback, /<form\b|<textarea\b|action="\/api/);
assert.ok(!files.includes('_headers'), 'Cloudflare metadata must not be distributed as Caddy configuration');
console.log(`Self-hosted: ${pages.length} pages, local links/fragments/assets, no GitHub prefix, feedback disabled. ${directory}`);
