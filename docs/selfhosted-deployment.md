# Ubuntu / Caddy 靜態模式

此模式僅提供靜態資訊網站，**不包含回饋 API、Cloudflare D1 或 Discord Bot 的遷移**。內網目標為 `http://192.168.1.131:8080`，base `/`。預設 `astro.config.mjs`、GitHub `/aeust-life/`、現有 CI workflows 均保留。

## Windows PowerShell

在 repository 根目錄執行（不需要另設環境變數或改 `.env`）：

```powershell
npm.cmd run check
npm.cmd run check:tests
npm.cmd test
npm.cmd run build:selfhosted
if ($LASTEXITCODE -ne 0) { throw 'Self-hosted build failed; do not copy an older release' }
npm.cmd run test:selfhosted
if ($LASTEXITCODE -ne 0) { throw 'Artifact verification failed' }
npm.cmd run test:selfhosted:browser
if ($LASTEXITCODE -ne 0) { throw 'Browser verification failed' }
$release = (Get-Content -LiteralPath frontend/selfhosted-dist/latest.txt -Raw).Trim()
$artifact = Join-Path (Resolve-Path frontend/selfhosted-dist).Path $release
Write-Output $artifact
```

每次建置使用新的 **`frontend/selfhosted-dist/build-XXXXXX/`**。只有成功建置才更新 `latest.txt`；失敗目錄與先前成功版本均保留，不自動清理。後續檢查讀取 latest.txt，因此務必檢查 build exit code，不能把失敗後的舊版本當新版本。

只傳送 `$artifact` **目錄中的內容**至伺服器新 release 目錄；不要傳送整個 selfhosted-dist 父目錄、repository、`.env`、node_modules、.local、Bot 或資料庫。產物不含 Cloudflare `_headers`；Caddy 不讀此檔，HTTP headers 應在 Caddyfile 設定。執行包裝指令即可，不要直接用 Astro 指定舊的 outDir。

原 GitHub Pages 驗證方式不變：

```powershell
npm.cmd run build
npm.cmd run test:build
```

注意原 Astro build 會清空 `frontend/dist`。執行前確認那是可重建的產物；不要把使用者檔案放入該目錄。本次已先保存其副本於 `.local/pre-selfhost-dist-18c144b8ab6749ceb620fd68639f5bb5`，未修改既有備份。

## 回饋行為

獨立設定強制靜態模式。`/feedback/` 顯示「回饋功能暫不可用」，不輸出 form/textarea/submit，不要求輸入個資；既有前端初始化找不到表單即返回，因此不發送 `/api` 請求。原 GitHub／Cloudflare 建置仍輸出原表單及原 API 行為。未將 API 改到假端點或假裝儲存成功。

若有公開 Discord URL，仍只是既有外部連結，不代表 Bot 被遷移或此任務驗證其可用性。未配置時顯示入口準備中。

## Caddy（手動步驟，這次沒有操作 Ubuntu）

範例：[Caddyfile.selfhosted.example](Caddyfile.selfhosted.example)。先將 `/srv/aeust-life/current` 換成實際站台目錄，確認 Caddy 使用者具唯讀存取及上層 traverse 權限；不要把整個 repository 當 web root。

1. 傳送通過驗證的產物到新的 release 目錄，不直接覆蓋線上目錄。
2. 在 Ubuntu 以 `caddy validate --config <候選設定檔路徑> --adapter caddyfile` 驗證，審查既有站台設定；本次未在 Caddy 執行 validate。
3. 維護者核准後，切換 current 到新 release 並 reload；保留前一版目錄以便回滾，不自動刪除任何目錄。
4. 確認首頁與 `/explore/`、`/feedback/`、favicon、`/_astro/*` 回應正常；未知路徑是 **404**，`/api` 與 `/api/feedback` 是 **503**；不要用 SPA fallback 將所有錯誤改回首頁 200。
5. 在真手機／桌面確認導覽、搜尋、樣式與回饋不可用訊息。瀏覽器 Network 不應出現 API 請求。

此範例明確使用 HTTP，只供受控內網測試；未配置 TLS、Ubuntu firewall 或外部網域，不能視為公開網際網路正式環境已驗收。回滾只需切回前一靜態 release；本模式不涉及資料庫還原。

依據 [Caddy file_server](https://caddyserver.com/docs/caddyfile/directives/file_server) 與 [handle_errors](https://caddyserver.com/docs/caddyfile/directives/handle_errors)，錯誤處理中的 file_server 保留 404 狀態。這是依官方文件準備的範例，並非已在你的伺服器驗證的配置。

## 本次結果與修改範圍

- check：0 errors、0 warnings；check:tests 通過；npm test 42/42。
- 預設 build：12 頁；既有 test:build 通過，仍使用 `/aeust-life/`。
- Self-hosted build：12 頁；test:selfhosted 通過，驗證路由、HTML/CSS 引用、錨點、無 GitHub 前綴及禁用回饋。
- `npm run test:selfhosted:browser`：360px／1440px 共 22 組頁面通過，無資源／JavaScript 錯誤或 API 請求；禁用回饋、導覽與 404 通過。此驗證是 Windows 本機 host，不能替代 Caddy／Ubuntu 實測。
- 本次成功產物為 `frontend/selfhosted-dist/build-esDksD/`；後續重建請以當次成功輸出與 latest.txt 為準。初次 sandbox build／browser 遇 spawn EPERM，取得子程序執行許可後重跑通過。
- 獨立唯讀程式碼審查未發現 blocker／important；沒有宣稱 Caddy validate 或 Ubuntu 實機測試通過。
- 修改：`.gitignore`、`package.json`、`frontend/tsconfig.json`；新增 `frontend/astro.selfhosted.config.mjs` 及三個 `scripts/*selfhosted*.mjs`。
- BASE_URL 修改：`frontend/src/layouts/Layout.astro`、`pages/index.astro`、`about.astro`、`404.astro`、`explore.astro`、`roadmap.astro`；`feedback.astro` 增加靜態模式不可用分支。
- 文件：本文件、Caddy 範例、`docs/superpowers/plans/2026-10-29-selfhosted.md`。
- Bot、資料庫、舊備份、Cloudflare 正式資源、Ubuntu 與 CI workflows 本次均未修改；未 commit/push/deploy 或切換分支。
