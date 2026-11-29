# Cloudflare 部署前準備

本次沒有登入、建立雲端資源、部署或推送 GitHub。下列是維護者未來手動操作流程，不是已完成的事項。

## 先完成本機驗收

1. 在允許網路與開發子程序的 Windows 終端 `npm ci`。
2. `npm run check`、`npm run check:tests`、`npm test`、`npm run build`、`npm run test:build` 全部通過。
3. `npm run setup:cloudflare` 後保存 `backend/tooling/package-lock.json`，以後該工具安裝改用 `npm ci --prefix backend/tooling`。
4. `npm run build:worker` 與 `npm run test:d1` 必須通過。啟動 `npm run db:migrate`、`npm run dev:api` 與前端，測試真 D1 表單流程。
5. 實際瀏覽器檢查 360/768/1440px、鍵盤、無 JavaScript、網路中斷、429 與 503；確認成功與失敗不遺失使用者未送出的內容。
6. 執行 `npm audit`、`npm audit --prefix ticket-bot`、`npm audit --prefix backend/tooling`，評估安全更新。本次三組回報 0 項漏洞；發布時仍需重跑。

## 建立資源（只由維護者手動執行）

先登入自己的 Cloudflare 帳號，確認方案、資源限制與可能費用；不要把憑證傳給聊天或提交到 Git。

在 `backend` 目錄，工具位置為 `tooling/node_modules/wrangler/bin/wrangler.js`。登入後可手動執行 `node tooling/node_modules/wrangler/bin/wrangler.js d1 create aeust-life-feedback`，取得真正 UUID。此操作會建立遠端資源，本次未執行。

從 `backend/wrangler.production.example.jsonc` 複製為 `backend/wrangler.production.jsonc`，填入已建立的 UUID、自己的網域與 zone，確認：

- `ENVIRONMENT` 必須為 `production`。
- `ALLOWED_ORIGINS` 必須為精確的 HTTPS 網站來源，不包含本機、wildcard 或尾斜線。
- `DB` 指向正式 D1，migration 路徑正確。
- 兩組限流 namespace 在帳號內獨立，不與其他專案碰撞。
- 同網域 Worker route 為 `你的網域/api/*`；Pages 處理其他頁面。
- `workers_dev` 維持 false，除非另有驗證過的公開入口設計。

確認後才在 backend 執行：

```powershell
# 會變更遠端資料庫；僅在明確準備發布後由維護者執行
node tooling/node_modules/wrangler/bin/wrangler.js d1 migrations apply aeust-life-feedback --remote --config wrangler.production.jsonc
# 會發布 Worker；本專案 CI 不會執行
node tooling/node_modules/wrangler/bin/wrangler.js deploy --config wrangler.production.jsonc
```

## Pages

以 `aeust-life/` 作為 GitHub Repository 根目錄（不要把上一層的 .scratch 或 npm cache 推送）。Cloudflare Pages 建置命令 `npm ci && npm run build:pages && npm run test:pages`，輸出 **`frontend/pages-dist`**，Node 24.13+（小於 25）。此產物將網站放在 `/aeust-life/`，根路徑 302 導向首頁，根目錄保留 404、安全標頭及快取規則。不要直接把原本 `frontend/dist` 發布到 Cloudflare 網域根目錄，否則既有連結與資源路徑不符。

設定自訂網域後，將同網域 `/api/*` route 交給 Worker。僅發布靜態網站到 pages.dev 不會自動建立 API。GitHub Pages workflow 已改為手動預覽發布，並先執行 check/test/build；GitHub Pages 不具備本專案的同網域 Worker/D1 API 與 `_headers` 功能，不能視為完整正式服務。這次未觸發任何 workflow。

本機以 `npm run build`、`npm run build:pages`、`npm run test:production` 驗證產物與表單；最後一個指令建立新的 `.local/production-test-*` SQLite，執行現有 HTTP/browser 測試，不使用 `.env` 或既有資料庫。它是本機測試伺服器，不取代 Cloudflare edge 驗收。

目前架構固定使用同 origin API，不需 PUBLIC_API_URL，CSP `connect-src 'self'` 可保持簡單。若未來改分離 API 網域，需要同時更新前端 endpoint、CSP、CORS 與測試；不能只放寬成 `*`。

`frontend/public/_headers` 會複製到輸出。部署後確認 CSP、nosniff、Permissions-Policy、Referrer-Policy、frame 防護都實際存在；Vite dev server 不會讀取 Pages `_headers`。

## 開放學生使用以前

- 驗證真實 API 201 後 D1 確有資料；測試 400/403/405/413/415/429/503，且沒有公開讀取端點。
- 確認 HTTPS，必要時在網域層設定 HSTS；不盲目啟用 includeSubDomains／preload。
- 確定資料保存期限、清除流程、管理權限與私人安全回報管道。
- 評估校園共享 IP 限流誤擋。原生 limiter 每 Cloudflare 位置生效且非精確全球計數；不可把它當成本上限保證。
- 依濫用情況設計 Turnstile／WAF，設定用量通知。這些尚未啟用。
- 公開 GitHub Repo 後才填入 `frontend/src/config.ts` 的 repositoryUrl。不要假設 repo 已存在。

官方參考：[Astro CSS](https://docs.astro.build/en/guides/styling/)、[Tailwind PostCSS](https://tailwindcss.com/docs/installation/using-postcss)、[D1 本機開發](https://developers.cloudflare.com/d1/best-practices/local-development/)、[Rate Limiting binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)。

## 環境變數與 Bot 部署

- Worker：`ENVIRONMENT=production`、`ALLOWED_ORIGINS=https://你的網域`；bindings 為 `DB`、`FEEDBACK_LIMITER`、`GLOBAL_LIMITER`。Cloudflare 部署憑證只放平台 secret，不放 `PUBLIC_*`。
- 前端：選用 `PUBLIC_DISCORD_TICKET_URL`（公開 Discord 邀請／頻道網址）；未設定即顯示準備中。不可放 Bot Token。現有 Astro `site` 仍指向 GitHub；換網域時由維護者更新（目前未輸出 canonical/sitemap）。
- Bot：必填 `DISCORD_BOT_TOKEN`、`DISCORD_APPLICATION_ID`、`DISCORD_GUILD_ID`、`DISCORD_DEVELOPER_ROLE_ID`、`DISCORD_STUDENT_ROLE_ID`、`DISCORD_TICKET_CATEGORY_ID`、`DISCORD_PANEL_CHANNEL_ID`。詳見 `ticket-bot/README.md`。
- `TICKET_DB_PATH` 正式環境應使用持久磁碟的絕對路徑；預設相對 Bot 工作目錄 `./data/tickets.sqlite`。`TICKET_COOLDOWN_SECONDS` 預設 60（10–3600），`TICKET_RETENTION_DAYS` 預設 30（1–365）。
- Bot 是常駐 Node 程序，不部署在 Pages/Workers。只啟動一個實例；使用服務管理器與固定工作目錄、私有 OS 帳號及資料目錄 ACL。重啟延遲至少超過 30 秒 lease，禁止兩台主機各用自己的 DB 操作同一 guild。
- 部署前 `npm ci`、`npm ci --prefix ticket-bot --ignore-scripts`，再執行 Bot check/build/test。正式 `start` 會讀設定並執行 reconciliation，可能修改既有 Ticket；只能由維護者在發布時操作。本次未 start/register 或連線 Discord。

## 備份與回滾（本次未對正式環境執行）

1. 發布前記錄 Pages deployment ID、Worker version ID、Bot 版本與設定版本；取得受權限保護的 D1 備份／還原點。所有備份不可提交 Git，也不可當公開建置產物。
2. Bot 先停止並確認程序退出，再備份完整資料目錄（含仍存在的 SQLite WAL/SHM），不要在運行中只複製主 `.sqlite` 檔。將副本置於受控加密儲存；用隔離副本執行 `PRAGMA integrity_check`、核對未結 Ticket 數量，並驗證還原。不得用正式學生內容做功能測試。
3. Pages 回滾到已驗收 deployment；Worker 回滾到與目前 schema 相容版本。不要執行反向 SQL、刪表或把舊 DB 直接覆寫新資料；D1 資料還原會影響發布後寫入，需另行評估與授權。
4. Bot 回滾先停服務，備份當前 DB，再恢復相容的程式版本並沿用同一持久 DB。等待 lease 到期；不得刪除 lease/creating 記錄或自動 release。SQLite metadata 無法復原已刪除的 Discord 訊息或頻道。
5. 任何資料還原先在隔離環境驗證；確認 Ticket UUID/channel 對應及權限後才由維護者恢復服務。無相容回滾版本時維持停止，不冒險變更正式資料。

Cloudflare 行為參考：[Serving Pages / 404](https://developers.cloudflare.com/pages/configuration/serving-pages/)、[Headers](https://developers.cloudflare.com/pages/configuration/headers/)、[Redirects](https://developers.cloudflare.com/pages/configuration/redirects/)。

## Pilot Turnstile / staging prerequisites
Use distinct staging and production widgets, exact allowed origins/hostnames, D1 UUIDs, limiter namespaces and Worker names. backend/wrangler.staging.example.jsonc and production example are deliberately placeholders, not deployable credentials. Supply TURNSTILE_SECRET_KEY as a Worker secret through the approved operator, and PUBLIC_TURNSTILE_SITEKEY as a public build setting. Production rejects known test-secret prefixes and missing configuration. Never use local ENVIRONMENT on a public host.

The production example uses a coarse 60/min source threshold alongside global protection and one-write-per-challenge uniqueness, rather than the restrictive local test default 5/min. It still requires shared-campus load verification; a limiter is not a hard daily Free quota guard. No remote settings have been changed.

Feedback IDs in nonlocal deployments now use challenge-v1:SHA256 rather than random UUID. Existing TEXT primary key accepts both formats; no migration is required. Do not assume all IDs are UUIDs in future tools. The fingerprint prevents replay only while its row exists, so approved retention/deletion must exceed the five-minute challenge validity plus clock allowance. Legitimate retries need a new challenge; the client preserves text and does not retry automatically.

CSP now allows challenges.cloudflare.com only for script/connect/frame use; no unsafe-inline or broad wildcard was added. Browser lifecycle tests use explicitly synthetic challenge responses; staging must separately test real widget rendering, CSP, hostname/action and successful/replayed/expired Siteverify results.
