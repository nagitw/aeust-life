import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const output = resolve('.local/pilot-offline-demo');
await mkdir(output, { recursive: true });
const routes = ['home','explore','events','clubs','hangouts','food','marketplace','housing','feedback','about'];
const sections = [];
for (const scheme of ['light', 'dark']) {
  const report = JSON.parse(await readFile(`.local/release-ui/final-${scheme}/report.json`, 'utf8'));
  await writeFile(resolve(output, `${scheme}-report.json`), JSON.stringify(report, null, 2));
  for (const route of routes) {
    const images = [];
    for (const width of [375,1440]) {
      const name = `${scheme}-${route}-${width}.png`;
      await copyFile(`.local/release-ui/final-${scheme}/${route}-${width}.png`, resolve(output, name));
      images.push(`<figure><figcaption>${width}px / ${scheme}</figcaption><a href="${name}"><img src="${name}" alt="${route} ${width}px ${scheme} dated local screenshot" loading="lazy"></a></figure>`);
    }
    sections.push(`<details><summary>${route} — ${scheme}</summary>${images.join('')}</details>`);
  }
}
const html = `<!doctype html><html lang="zh-Hant-TW"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'; style-src 'unsafe-inline'"><title>AEUST Life — 離線展示證據</title><style>body{font:16px/1.7 system-ui,sans-serif;max-width:1000px;margin:32px auto;padding:0 20px;color:#242821;background:#f6f4ec}details{border:1px solid #65695f;padding:12px;margin:16px 0}summary{cursor:pointer;font-weight:bold}img{max-width:100%;height:auto}figure{margin:12px 0}a{color:#84301c}</style><h1>AEUST Life — 離線展示證據</h1><p>2026-11-30 本機建置截圖，供網路故障時展示。這是靜態歷史證據，沒有即時登入、資料寫入、雲端驗證或 Discord 連線；不能當成正式服務已上線。示範揪團及空庫存維持原本標示。</p><p>正式發布狀態：NO-GO。校方身分／資料治理與獨立測試部署尚待確認。</p>${sections.join('')}</html>`;
await writeFile(resolve(output, 'index.html'), html);
console.log(`Offline evidence package: ${output}/index.html (${sections.length * 2} screenshots; no server required).`);
