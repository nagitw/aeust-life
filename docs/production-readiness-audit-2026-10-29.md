# AEUST Life 上線前審查報告

## 結論

**NO-GO：尚不可宣稱完整正式服務已驗收。** 本機可完成的修復與測試已完成；本次檢查範圍未留下已確認的 Critical / High 程式缺陷，但雲端及真實 Discord 驗收、資料保存決策、持久磁碟與備份還原仍欠證據。不得將離線 mock 測試等同正式權限驗證。

本次未 push、merge、部署、登入 Discord、register/start Bot 或操作正式資料。未讀寫 `.env`、Token、憑證或正式 SQLite；測試資料均為虛構／隔離資料。沒有新增套件。

## 起始狀態與範圍

起始 `git status --short --branch`：`main...origin/main`，15 個已追蹤檔案有修改，另有既有未追蹤功能、測試、tooling lockfile 及整個 `ticket-bot/`。已建立 **audit/production-readiness**。未覆蓋既有工作；未建立 commit，以免將原有未追蹤 Bot 或混合修改當成本次成果提交。

起始已修改：`.env.example`、`.gitignore`、`frontend/src/components/ClubGuide.astro`、`TopicCard.astro`、`frontend/src/config.ts`、`data/clubs.ts`、`data/topics.ts`、`layouts/Layout.astro`、`pages/[topic].astro`、`pages/about.astro`、`pages/feedback.astro`、`styles/global.css`、`scripts/check-build.mjs`、`test-browser.mjs`、`test-http.mjs`。

已讀實際 Astro 頁面／共用版型／互動腳本、Worker API／驗證與 SQL、Wrangler local/production example、CI/deploy workflow、Ticket Bot 的 config/security/discord/service/store/main/diagnostics 與測試。未找到工作區 AGENTS.md。環境 Node 24.13.0、npm 11.6.2、Windows PowerShell；Astro 7.3.3、discord.js 14.27.0、Wrangler 4.149.0。

## 分級問題與處理

| 等級 | 問題與風險 | 狀態 |
| --- | --- | --- |
| Critical | 本次檢查未發現 | 不代表完整滲透測試或絕對無漏洞 |
| High | 原自動發布 GitHub Pages，但表單依賴同 origin Worker/D1；無法提供完整正式回饋服務 | 改為手動預覽發布，加入 check/test/build gate；正式流程明確使用 Cloudflare 自訂網域，遠端配置待驗收 |
| High | Astro `/aeust-life/` base 與原 Cloudflare 根目錄輸出不符，頁面／資源可能 404 | 新增 Cloudflare 專用產物 `frontend/pages-dist/aeust-life/`，根 redirect/404/headers；產物與 HTTP 測試通過 |
| High | 未結票主離開 guild，Unknown Member 使 secure/reconcile 拋錯並導致 Bot 啟動 fatal | 僅明確 10007 改用 Developer/Bot 權限，移除票主 overwrite；不刪票、不 release；新增離群／重入與其他錯誤測試，全套 81/81 |
| Medium | 360px 首頁 Grid 被裝飾區固定寬度撐大，導致水平捲動 | `minmax(0,1fr)` 修復；原失敗瀏覽器案例及 30 組響應式路由通過 |
| Medium | CI 缺 Bot 與完整產物瀏覽器驗證 | 加入 Bot check/build/test、Cloudflare artifact、Playwright/HTTP gate；尚未在 GitHub runner 實際執行 |
| Medium / 發布阻擋 | 正式 DNS、Worker route、D1、HTTPS headers、Discord 真實多角色隔離、持久磁碟及備份還原缺驗收紀錄 | 未執行正式操作；見人工清單 |
| Medium / 發布阻擋 | 回饋保存期限、刪除與管理者聯絡方式尚未定案，公開頁仍說部署前確認 | 需維護者決策，未替使用者制定資料政策 |
| Low | 導覽 `aria-current` 尾斜線與 base 路徑比對錯誤 | 修復並以建置 HTML 檢查 |
| Low | `_headers` 快取規則未含 base；建置檢查漏 404 與未來活動詳情 | 修復快取路徑，遍歷所有輸出 HTML；目前 12 頁 |
| Low | CI tooling 使用 npm install 而非 lockfile 安裝 | 改為 `npm ci --prefix backend/tooling`；該 lockfile 原本未追蹤，發布前需納入審閱 |
| Low / 保留 | 本機手動放入 pages-dist 根目錄的舊檔不會被 Astro 子目錄清除 | 發布必須使用乾淨 checkout/CI，不將任意檔案放入產物目錄；未加入破壞性自動清理 |
| Low / 保留 | Astro site 仍為 GitHub URL；root README 部分舊版本描述及 2KiB 說明與目前 12KiB body 上限不一致 | 部署文件以實際程式為準；正式網域未知，未擅自替換；目前無 canonical/sitemap 輸出 |

## 功能、安全與可靠性盤點

- 首頁／探索／回饋／關於／路線圖與所有主題、404 均可建置。社團 47 筆資料、篩選與缺少聯絡資訊呈現通過測試；美食有已核對資料與待確認線索分流。
- 活動正式清單目前為空，二手正式庫存為空；揪團是明確標示的 3 筆示範。這些不是交易、報名或發文功能已上線的證據；本次沒有新增這些功能。活動詳情無正式記錄可產生，但既有活動 fixture 的瀏覽器測試有通過。
- API 使用 prepared SQL、嚴格欄位／型別／字數驗證、串流 body 上限、精確 Origin allowlist、雙 limiter、binding 缺漏 fail closed；沒有公開讀取回饋 API。前端使用文字輸出，對外 URL 有白名單驗證，建置無 inline executable script／handler。
- 前端僅明確 201 + `{ok:true}` 才顯示成功；12 秒 timeout；不明結果不自動重試。400/403/405/413/415/429/503 與資料庫錯誤已有 unit coverage。Origin 不是身份驗證；限流也不是精確全球成本上限。
- Bot fresh REST actor 授權、guild/panel 限定、每人唯一未結票、persistent interaction claim、明確私人 overwrite、無 mentions、只開 Guilds intent。一般學生隔離有離線測試；guild owner / Administrator 的 Discord 內建繞過仍存在且已有文件說明。
- SQLite WAL、交易、唯一索引、30 秒 lease、creating/open/closing 恢復及保留不明請求有測試。API/權限異常仍可能讓啟動恢復 fail closed，需維護者依安全診斷處理，不能刪 DB 或自動 release 解套。
- Worker 日誌僅 event/status；Bot diagnostic 只保留固定 type/stage/數字 code，測試確認不含 Token、訊息內容與原始 API body。有限來源碼掃描未找到 PEM private key／mfa token 格式；沒有讀取私密設定，也沒有進行完整 Git 歷史 secret scan。
- 三組 npm audit 為 0 漏洞，不表示所有未公開漏洞不存在。前端 `_astro` 12 個資產合計約 65.8KB（未壓縮），其中 JS 約 13.6KB；Worker dry-run 6.49KiB / gzip 2.48KiB。未跑 Lighthouse、真實慢網路或負載測試。

## 實際測試結果

| 指令 | 真實結果 |
| --- | --- |
| `npm run check` | 前端 0 errors / warnings / hints，後端 tsc 通過 |
| `npm run check:tests` | 通過 |
| `npm test` | 42/42 通過 |
| `npm run build` | 12 靜態頁建置成功 |
| `npm run test:build` | 12 頁含 404、root-relative links、CSP、landmarks 通過 |
| `npm run build:pages` / `npm run test:pages` | base-path 頁面／資源、root 404、redirect、cache、active nav 通過 |
| `npm run build:worker` | Wrangler deploy **--dry-run** 通過，未發布 |
| `npm run test:d1` | 隔離 local D1 migration、重複套用、SQL persistence 通過 |
| `npm --prefix ticket-bot run check` / `run build` | 通過 |
| `npm --prefix ticket-bot test` | 修復後 **81/81** 通過；含權限、建立、回覆、關閉、恢復、SQLite 重開與進程鎖 |
| `npm run test:production` | 新隔離 SQLite；呼叫既有 test-http + test-browser：10 頁 HTTP、30 組 360/768/1440 響應式、送出成功、驗證、離線/429/503 保留、鍵盤、no-JS 通過；另檢查 root 302 和未知路由 404 |
| `node scripts/test-clubs.mjs` | 47 records、分類／搜尋／空狀態／鍵盤／3 widths／no-JS 通過 |
| `node scripts/test-events.mjs` | fixture 排序／過期／篩選／搜尋／鍵盤／3 widths／no-JS 通過 |
| `node scripts/test-food.mjs` | cards／缺資料／搜尋／隨機／空狀態／20 responsive checks／CSP 通過 |
| `node scripts/test-pass-it-on.mjs` | 空正式庫存／搜尋／篩選／準備中文案／鍵盤／no-JS 通過 |
| `node scripts/test-hangouts.mjs` | 3 demos／篩選／缺日期與聯絡行為／鍵盤／3 widths／no-JS 通過 |
| `npm audit --json`（root、`--prefix ticket-bot`、`--prefix backend/tooling`） | 全部 0 vulnerabilities；紀錄位於忽略的 `.local/audit-*.json` |
| `git diff --check` | **未全數通過**：起始已修改的 `frontend/src/config.ts:21` 有 EOF 空白行，保留未動；另有 Windows CRLF 提示。不是 check/test/build 失敗 |

最初沙箱下 esbuild/Wrangler/Edge/部分 Bot 子程序回報 `spawn EPERM`；取得執行許可後重跑通過，未透過改測試掩蓋限制。首頁原先在 360px 實際失敗，修復後通過。Bot 新離群回歸測試也先確認失敗，再修復通過。

首頁 360px 與 1440px 截圖已實際檢視，無明顯文字裁切；截圖位於 `.local/screenshots/home-{360,768,1440}.png`。瀏覽器測試為 headless Edge，本機模擬產物 host；不等同 Cloudflare edge 或真手機驗收。

## 本次實際修改清單

- `.github/workflows/ci.yml`：Bot／Pages／瀏覽器 gate、locked tooling install。
- `.github/workflows/deploy.yml`：取消 push 自動發布；手動 GitHub 預覽加入測試。
- `.gitignore`：只新增 pages-dist 忽略。
- `package.json`：新增 build:pages、test:pages、test:production。
- `frontend/public/_headers`：cache base path。
- `frontend/tsconfig.json`：排除新建置產物。
- `frontend/src/layouts/Layout.astro`：只修 active nav 比對。
- `frontend/src/styles/global.css`：只修手機 hero grid。
- `scripts/check-build.mjs`：所有 HTML／404 檢查。
- `scripts/test-browser.mjs`：補 429／503 內容保留案例。
- `scripts/prepare-pages.mjs`、`scripts/check-pages.mjs`、`scripts/test-production.mjs`：新增產物整理／驗證與隔離 host。
- `ticket-bot/src/discord.ts`、`ticket-bot/tests/discord.test.ts`、`ticket-bot/README.md`：離群恢復修復、2 個測試及行為說明（其餘 Bot 為原有未追蹤工作）。
- `docs/deployment.md`：實際部署環境、備份／回滾。
- `docs/superpowers/plans/2026-10-29-production-readiness.md`、本報告：計畫、決策與驗收紀錄。

## 尚需人工驗證／發布阻擋

1. 在獨立測試 Cloudflare 環境確認 `/` redirect、`/aeust-life/*`、`/api/*`、404 HTTP status、HTTPS、安全標頭、快取、Origin allowlist、D1 201 持久化及錯誤碼。不要直接用正式學生回饋測試。
2. 獨立 Discord test guild：普通 Student A/B、多角色成員、Developer、Bot 的可見／不可見矩陣；建立、重複點擊、reply、close、recover、重啟、離群／重入及權限撤除。明確記錄 Administrator 例外。僅合成測試帳號與測試 DB。
3. 正式主機持久磁碟、ACL、單實例 supervisor、超過 30 秒 restart delay、失敗警示與定期備份；使用隔離合成 DB 演練完整備份／還原。確認 D1 的備份與還原程序。
4. 實際手機 Safari/Chrome、縮放、螢幕閱讀器、焦點順序／對比、慢網路與較長文字。外部學校／社團／地圖連結本次未逐一連線查證。
5. 確定回饋保留期限／清除執行者／安全聯絡方式，更新公開說明；確認空活動／空二手／示範揪團符合首版發布範圍。
6. 由維護者審閱原有未追蹤檔（尤其 Bot、tests、tooling lockfile），只納入必要檔案；在乾淨 checkout 重跑 Linux GitHub CI。本次沒有遠端 CI 成功證據。

## 部署與回滾

詳細步驟見 [deployment.md](deployment.md)。僅提供操作手冊，未執行遠端命令。

先固定已驗收程式版本、D1 備份／還原點、Pages deployment 與 Worker version，再由維護者填寫正式 Wrangler UUID/domain/zone；核准後 migration → Worker → Cloudflare Pages（build:pages、output pages-dist）→ smoke tests。Bot 以獨立 Node 服務、私有環境設定、同一持久 DB 單實例運行。

回滾優先切回已驗收的 Pages／Worker／Bot 程式版本，保留相容 DB；不自動反向 migration、覆寫 DB 或 release 工單。Bot 停止後才備份完整 SQLite 資料目錄，含存在的 WAL/SHM；資料還原須另外授權、隔離驗證，且不能復原已刪除的 Discord 訊息。

平台配置依據：[Cloudflare Serving Pages](https://developers.cloudflare.com/pages/configuration/serving-pages/)、[Headers](https://developers.cloudflare.com/pages/configuration/headers/)、[Redirects](https://developers.cloudflare.com/pages/configuration/redirects/)。
