
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const directory = new URL('../frontend/dist/', import.meta.url);

const base = '/aeust-life/';

const routes = [
  '',
  'explore',
  'events',
  'clubs',
  'hangouts',
  'food',
  'marketplace',
  'housing',
  'about',
  'feedback',
];

function localFileExists(link) {
  const pathname = decodeURIComponent(
    new URL(link, 'https://example.test').pathname
  );

  if (!pathname.startsWith(base)) {
    return false;
  }

  const relative = pathname.slice(base.length);

  if (!relative) {
    return existsSync(new URL('index.html', directory));
  }

  if (relative.split('/').includes('..')) {
    return false;
  }

  const candidates = [
    relative,
    `${relative.replace(/\/$/, '')}/index.html`,
    `${relative.replace(/\/$/, '')}.html`,
  ];

  return candidates.some((candidate) => {
    return existsSync(new URL(candidate, directory));
  });
}

assert.ok(existsSync(new URL('404.html', directory)), 'Missing 404 page');
assert.ok(!existsSync(new URL('roadmap/index.html', directory)), 'Roadmap must not be a public page');
for (const route of routes) assert.ok(existsSync(new URL(route ? `${route}/index.html` : 'index.html', directory)), `Missing route ${route}`);
const pages = readdirSync(directory, { recursive: true }).filter(file => file.endsWith('.html'));
for (const filename of pages) {
  const route = filename.replaceAll('\\', '/').replace(/\/index\.html$/, '');
  const page = new URL(
    filename.replaceAll('\\', '/'),
    directory
  );

  assert.ok(
    existsSync(page),
    `Missing built page: /${route}`
  );

  const html = readFileSync(page, 'utf8');

  assert.match(html, /lang="zh-Hant-TW"/);
  assert.doesNotMatch(html, /href="\/aeust-life\/roadmap\/"|開發進度|BUILDING IN PUBLIC|還在施工|看看我們走到哪了/);
  assert.match(html, /<h1(?:\s|>)/);
  assert.match(html, /id="main"/);
  assert.match(html, /http-equiv="Content-Security-Policy"/, 'GitHub Pages requires an HTML CSP fallback');

  if (route === 'feedback') {
    assert.match(html, /<form[^>]*method="post"/);
    assert.match(
      html,
      /<button[^>]*id="feedback-submit"[^>]*disabled/
    );
  }

  // No inline executable JavaScript.
  for (const match of html.matchAll(
    /<script\b([^>]*)>([\s\S]*?)<\/script>/g
  )) {
    assert.ok(
      /\bsrc=/.test(match[1]) ||
      /type="application\/(ld\+)?json"/.test(match[1]),
      `Inline script on /${route} violates CSP`
    );
  }

  // No inline styles or event handlers.
  assert.ok(
    !/<style\b|\sstyle=|\son(?:click|load|error|submit)=/.test(html),
    `Inline CSS/handlers on /${route} violate CSP`
  );

  // Check root-relative links against GitHub Pages base.
  for (const match of html.matchAll(
    /(?:href|src)="(\/(?!\/)[^"#?]*)/g
  )) {
    const link = match[1];

    assert.ok(
      localFileExists(link),
      `Broken local URL ${link} on /${route}`
    );
  }
}

assert.ok(
  existsSync(new URL('_headers', directory)),
  'Missing _headers file'
);

console.log(
  `Built HTML verified: ${pages.length} pages including 404, local links, CSP compatibility and landmarks.`
);

console.log(fileURLToPath(directory));
