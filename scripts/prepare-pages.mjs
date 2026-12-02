import { copyFileSync, writeFileSync } from 'node:fs';

// Astro builds directly into this base-path directory and clears stale pages.
// Keep host metadata at the deployment root, including a non-SPA 404 fallback.
const root = new URL('../frontend/pages-dist/', import.meta.url);
copyFileSync(new URL('aeust-life/_headers', root), new URL('_headers', root));
copyFileSync(new URL('aeust-life/404.html', root), new URL('404.html', root));
writeFileSync(new URL('_redirects', root), [
  '/ /aeust-life/ 302',
  '/roadmap /aeust-life/ 301',
  '/roadmap/ /aeust-life/ 301',
  '/aeust-life/roadmap /aeust-life/ 301',
  '/aeust-life/roadmap/ /aeust-life/ 301',
  '',
].join('\n'));
