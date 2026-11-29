import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { spawn } from 'node:child_process';
const root = resolve('frontend/pages-dist/aeust-life');
await mkdir('.local/lighthouse', { recursive: true });
const headerLines = (await readFile(resolve(root, '_headers'), 'utf8')).split('\n\n')[0].split('\n').slice(1);
const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (!path.startsWith('/aeust-life/')) { res.writeHead(404).end(); return; }
    const file = resolve(root, '.' + path.slice('/aeust-life'.length) + (path.endsWith('/') ? 'index.html' : ''));
    if (!file.startsWith(root + sep)) { res.writeHead(404).end(); return; }
    const data = await readFile(file);
    for (const line of headerLines) { const i = line.indexOf(':'); if (i > 0) res.setHeader(line.slice(0, i).trim(), line.slice(i + 1).trim()); }
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' })[extname(file)] ?? 'application/octet-stream');
    res.end(data);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
try {
  const cli = resolve('.local/lighthouse-tools/node_modules/lighthouse/cli/index.js');
  await new Promise((resolveRun, reject) => {
    const child = spawn(process.execPath, [cli, `http://127.0.0.1:${server.address().port}/aeust-life/`, '--chrome-flags=--headless', '--output=json', '--output=html', '--output-path=.local/lighthouse/pilot', '--only-categories=performance,accessibility', '--quiet'], { windowsHide: true, stdio: 'inherit', env: { ...process.env, CHROME_PATH: process.env.CHROME_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' } });
    child.once('error', reject); child.once('exit', code => code === 0 ? resolveRun() : reject(new Error(`Lighthouse exited ${code}`)));
  });
  const report = JSON.parse(await readFile('.local/lighthouse/pilot.report.json', 'utf8'));
  console.log(JSON.stringify({ version: report.lighthouseVersion, url: report.finalDisplayedUrl, performance: report.categories.performance.score, accessibility: report.categories.accessibility.score, failures: Object.entries(report.audits).filter(([,a]) => a.score !== null && a.score < 0.9).map(([id,a]) => ({ id, title: a.title, score: a.score, displayValue: a.displayValue })) }, null, 2));
} finally { await new Promise(resolve => server.close(resolve)); }
