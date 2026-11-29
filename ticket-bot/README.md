# AEUST Life Discord Ticket Bot V0.1

### 離群票主恢復（上線審查修復）

若 Discord 明確回報 Unknown Member（10007），既有 Ticket 恢復時會移除票主的 overwrite，保留 Developer 與 Bot 存取，仍拒絕其他學生查看。保留原工單與 UUID，不自動刪除、結案或 release；Developer 可繼續 recover/close。原票主重新加入後，下一次權限修復會重新驗證並恢復該票主存取。網路、50013 或其他 API 錯誤仍失敗並保留工單，不當作離群。此分支已有離線回歸測試；真實測試 guild 的離群／重入／重啟仍需人工驗收。

安全真實 API 整合測試工具：`npm run test:integration`（預設離線 dry-run）。完整獨立測試設定、人工確認、復原與另行確認刪除流程見 [Discord Integration Test V1](docs/integration-test.md)。請勿使用正式 Token、Guild 或 DB。

獨立 TypeScript 後端程序，不修改 Astro、匿名回饋 API 或資料庫。不會自動登入 Discord、部署或建立 GitHub Issue。使用 `discord.js 14.27.0`，沿用 repo 的 TypeScript、Node 24.13+ 內建 SQLite 與測試工具；不需要額外 SQLite native addon。

## 本地安裝與測試

在 repo 根目錄：

```sh
npm ci
npm ci --prefix ticket-bot --ignore-scripts
npm --prefix ticket-bot run check
npm --prefix ticket-bot run build
npm --prefix ticket-bot test
```

測試使用暫存 SQLite 與替身 Discord adapter，無 Token、不連 Discord。Node 24 的 `node:sqlite` 可能顯示 experimental warning。`dist/` 是獨立 Bot 編譯輸出；不包含環境檔。

## 後端設定

將本目錄 `.env.example` 複製為本目錄 `.env`，僅在本機填寫。`.env`、SQLite、WAL 與編譯輸出已被 repo `.gitignore` 排除。不要把 Token 貼入回饋、Ticket、git、前端 `PUBLIC_*`、瀏覽器或 log。環境範例不含真實憑證。

| 設定 | 用途 |
| --- | --- |
| `DISCORD_BOT_TOKEN` | Discord Developer Portal 的 Bot Token，僅後端讀取 |
| `DISCORD_APPLICATION_ID` | 此 Bot 的 Application ID |
| `DISCORD_GUILD_ID` | 唯一允許的伺服器 ID |
| `DISCORD_DEVELOPER_ROLE_ID` | 可 setup、reply、close、recover 的可信任 Developer 角色 |
| `DISCORD_STUDENT_ROLE_ID` | 可開票的學生角色，由管理員指定給合格成員 |
| `DISCORD_TICKET_CATEGORY_ID` | 事先建立的專用 Ticket category |
| `DISCORD_PANEL_CHANNEL_ID` | 事先建立的公開入口文字頻道 |
| `TICKET_DB_PATH` | 持久磁碟資料庫位置，預設 `./data/tickets.sqlite`，相對於 Bot 工作目錄 |
| `TICKET_COOLDOWN_SECONDS` | 每人開新票間隔，預設 60 秒，允許 10–3600 |
| `TICKET_RETENTION_DAYS` | 已關票 metadata、互動紀錄與 audit 保存天數，預設 30，允許 1–365 |

資料目錄應只允許 Bot 執行帳號存取；Windows 請設定 NTFS ACL。備份 SQLite 時包含 WAL 或先停止程序，勿使用網路共用 SQLite。每個 guild 僅啟動一個程序、共用同一資料庫；不可用多份 DB 同時連相同 Bot。

## Discord 最小權限設定（人工操作，本實作不會替你執行）

1. 在 Developer Portal 建立專用 Application/Bot，安裝 scope 僅 `bot` 與 `applications.commands`。關閉所有 privileged intents；程式只請求 **Guilds**，不使用 Message Content、Guild Members 或 Presence Intent。
2. 不授予 **Administrator**、Mention Everyone、Manage Guild、Manage Messages、Manage Webhooks、Kick/Ban 等權限。Bot 的伺服器角色需 View Channel、Send Messages、Read Message History、Manage Channels、Manage Roles。建立頻道 API 的 overwrite allow／deny 都只能引用 Bot 在 guild 具有的權限，僅在 category 授權不足以滿足此限制。專用 Ticket category 也必須有效允許這五項，入口頻道只需前三項；可在其他 category 明確拒絕 Bot 管理權限以限制範圍。
3. Bot 角色順序放在 Developer／Student 角色之上；Developer／Student 角色不能是 managed role、`@everyone` 或含 Administrator。不要把 Developer 指派給不受信任成員。
4. Ticket category 與新建工單皆拒絕 `@everyone` 的 View Channel。建立時送出明確覆寫清單，只讓 Bot 看見，不繼承 category 其他角色的 allow。保存頻道 ID 後，以修改既有頻道 API 套用完整私人覆寫：僅 owner、Developer、Bot 被允許查看；owner／Developer 被拒絕 Manage Channels、Manage Roles。其他權限沿用伺服器角色設定：不要授予一般學生管理 Webhook、Mention Everyone 等不需要的權限。Bot 發送訊息仍全面停用 mentions；這不限制真人自行傳送的訊息。
5. **Discord 伺服器擁有者與 Administrator 永遠可繞過頻道覆寫。** 此 Bot 自己拒絕以 Administrator 運作，不能讓伺服器管理員看不到 Ticket。私人不等於匿名；請在伺服器政策告知這點。
6. 確認設定後才自行執行 `npm --prefix ticket-bot run register`。它只 upsert 本 Bot 的四個 guild commands，不覆蓋其他 commands。這是明確的 Discord 寫入操作，不包含在測試或啟動中。
7. Commands 預設權限為 `0`。到伺服器「整合 → 此 Bot → 指令」明確允許 Developer 使用 `/setup`、`/reply`、`/close`、`/recover`，並保留 Use Application Commands。即使 Administrator 可看到指令，執行時仍需符合 Developer 角色檢查。
8. 執行 `npm --prefix ticket-bot start`；在指定入口頻道執行 `/setup`。學生點按「開啟私人 Ticket」後，在新頻道直接描述想法；不需要讀取訊息內容的 Gateway Intent。

## 操作

- `/setup`：僅 Developer、僅指定 panel，發布按鈕。重複的同一 interaction 不會再次發布；再次手動輸入是明確的新發布。
- 開票按鈕：僅指定 guild 的 Student 真人成員，且按鈕必須由此 Bot 在指定 panel 發布。每人最多一張 creating/open/closing 工單；重複點擊回傳既有工單。
- `/reply content:...`：僅 Developer、僅資料庫記錄的 Ticket。Bot 不留存回覆內容；所有發送均 `allowedMentions: { parse: [], repliedUser: false }`。學生／Developer 可在私人頻道正常聊天，Bot 不讀取或轉存聊天。
- `/close confirm:true`：僅 Developer；**永久刪除 Ticket 頻道及其中訊息**，不匯出 transcript。先記錄 closing，再刪頻道，確認成功後才釋放每人一票限制。
- `/recover student:...`：Developer 檢查未結工單。若建立結果不明，以不含個資的 UUID topic 搜尋並接回同一頻道。若 closing，重試刪除；頻道已刪則結案。
- `/recover student:... release:true`：只有 **creating 至少十分鐘** 且 Discord 完整頻道列表確認查無工單時才釋放預留。操作前人工確認沒有殘留工單／其他 Bot 程序。無法確定或 API 錯誤時保持鎖定，避免重複工單。

## 一致性、安全與資料保存

- SQLite `BEGIN IMMEDIATE`、partial unique index 保證同 guild/user 一張未結工單；互動 ID primary key 去重、持久 cooldown、每人每 10 秒最多 5 個新互動。
- 單程序序列執行（等待隊列上限 50）；30 秒 DB runtime lease 防止一般重複啟動，10 秒續租。停止／當機後最多等待 30 秒再啟動。此機制不是分散式多副本部署方案。
- 先 ephemeral defer 再查權限／操作 API；每次執行以 REST 重新取得使用者與角色，不信任 custom ID 傳入的角色或 owner。
- 建頻道／發訊息遇到不明網路結果不自動重送；保留已處理 interaction 與開票預留。Discord 與 SQLite 不共享 transaction，V0.1 採「不確定時停止並人工 recover」，不承諾跨系統 exactly-once。
- 開票、復原、回覆前檢查頻道類型、guild、category、UUID topic；回覆前重設完整私人覆寫。人工竄改 owner/topic/category 時拒絕操作，需管理員檢查。
- SQLite 只保存必要 Discord guild/user/channel/interaction ID、工單 UUID、狀態與時間、操作 audit metadata；不保存姓名、學號、訊息、附件、Token 或錯誤 response body。audit 包含 permission denied、reserved/opened、reply/close/recover 與失敗事件。
- 每小時及啟動時清理已完成 metadata。未結工單必須保留到關票；Discord 上未結頻道與聊天不受此 SQLite retention 控制。Discord 本身的保存政策及管理員操作另計。
- 不要手動刪除 DB 解鎖，會失去未結工單對應；請使用 `/recover`。不要在不同實例間複製正在使用中的 DB。

## 本地驗收與仍需人工驗證

單元／權限測試涵蓋跨 guild 拒絕、Student/Developer 隔離、明確 overwrite、mention suppression、同時開票、重複互動、限流、雙 DB connection、重啟、未知建頻道結果、失敗關票復原、audit 不存內容、retention。沒有使用真實 Token 或測試伺服器，因此仍需在專用測試 guild 驗收：

1. Student A 開票後 Student B 看不到頻道；A 與 Developer 可聊天。
2. Student 無法 `/setup`、`/reply`、`/close`；移除角色後再試立即被拒絕。
3. Developer `/reply` 包含 `@everyone`／user／role mention 不產生通知。
4. 開票後重啟，重點按鈕仍回傳同張 Ticket；關票後頻道刪除且 cooldown 生效。
5. 破壞權限或中斷網路時，工單不會被錯誤釋放；修正後 `/recover` 可復原。

## 開票失敗修復與部署驗證

原先 `privateOverwrites` 拒絕了 Bot 最小權限中沒有的 Mention Everyone、Manage Webhooks、Create Instant Invite、Create Public/Private Threads。Discord [Create Guild Channel](https://github.com/discord/discord-api-docs/blob/main/developers/resources/guild.mdx#create-guild-channel) 限制 allow 與 deny 都必須是 Bot 在 guild 具有的權限；這使面板發送成功仍可能無法建立頻道。修復只使用必要的五項權限，不以 Administrator 或增加上述權限解決。歷史 `open_failed` 沒有保存 API 錯誤代碼，無法據此確認當次 Discord 回應。

安全診斷只含 `stage`、固定分類 `type`、數字 Discord API `code`（無 API code 時為 null），不含原始訊息、stack、URL、request body 或 Token。主程序輸出 JSON；服務失敗仍保留原有 `open_failed` 等事件，另寫 `failure:{...}` 至既有 audit action 欄位，無 schema migration。例：`{"stage":"channel_create","type":"discord_api","code":50013}`。這是格式示例，不代表已觀測到正式環境的代碼。

- `create_validate`：檢查角色、guild 與 category 有效權限；`missing_bot_guild_permissions` 表示 Bot 伺服器權限不足。
- `channel_create`：Discord 建立請求；`store_open`：Discord 成功後 SQLite 登記失敗。
- `create_member`：建立前以 REST 確認 owner 仍是本 guild 的非 Bot Student；`channel_secure`：ID 保存後套用完整私人權限失敗，應復原同一頻道，不再建立。
- `recover_find`：完整 REST 列表及已知 ID 交叉核對；重複標記、類型、category、ID 不符均停止。
- `recover_secure`：先替換完整私人覆寫，成功才接回 creating 工單；失敗保留鎖。

人工部署流程（本次本機修復不執行）：

1. 停止舊 Bot，確認只有一個程序，備份原 SQLite；保留資料庫位置，不刪除、重建或手改工單。停止後等待至少 30 秒讓 lease 到期。
2. 在 `ticket-bot/` 執行 `npm run check`、`npm run build`、`npm test`。指令不讀取 `.env`，不連 Discord；不需重新 register 或發布面板。
3. 核對上述五項 Bot guild 權限、category 有效權限及角色順序；不使用 Administrator。以原工作目錄及原 DB 路徑人工執行 `npm start`。
4. 注意啟動 reconciliation 會修正既有 Ticket 覆寫、接回 creating，並繼續先前已確認的 closing 刪除；這不是唯讀啟動。API 或安全核對失敗會停止啟動並保留預留。
5. Developer 執行 `/recover student:...`，先看具體結果。找到頻道則接回；找不到的 creating 仍保留。只有等待十分鐘、人工確認沒有遺留頻道／在途操作／其他程序後，才由 Developer 明確執行 `release:true`。不可用刪資料庫或 SQL UPDATE 取代復原。
6. 在測試 guild 以 Student A 開票、連點及重啟驗證同一工單；Student B（包含有其他一般角色者）應無法看見，A、Developer、Bot 可見。伺服器 owner／Administrator 的 Discord 平台例外仍適用。
7. 若仍失敗，只收集安全 JSON 的三個欄位定位階段與 API 代碼；不要啟用原始 REST/body/token debug log。

### 50013 後續修復：Create API 的 Manage Roles 特例

上述「位元未超過 guild 權限」仍不是充分條件。官方 [Create Guild Channel](https://github.com/discord/discord-api-docs/blob/main/developers/resources/guild.mdx#create-guild-channel) 另外規定：建立請求設定 `MANAGE_ROLES` overwrite 僅允許 guild Administrator。原本 `privateOverwrites()` 對 owner／Developer 的 deny 與 Bot 的 allow 都包含此位元，故即使 guild、category、角色順序都正確仍可能收到 50013。上一輪修復漏掉此獨立限制。

現在將建立與權限完成分開：

1. `creatingOverwrites()` 僅含 `@everyone` Role deny View Channel，以及 Bot Member allow View Channel、Send Messages、Read Message History、Manage Channels。所有 allow／deny 都不含 Manage Roles，不省略覆寫或同步 category；非管理員的學生／Developer 暫時不可見。
2. 建立成功立即保存 ID，再由 `secure()` 使用 [Modify Channel](https://github.com/discord/discord-api-docs/blob/main/developers/resources/channel.mdx#modify-channel) 套用原完整私人覆寫。Bot 在初始頻道仍繼承 guild 的 Manage Roles，初始清單未 deny 此權限。此步驟是修改既有頻道，不是再次建立。
3. POST 結果不明或 ID 無法保存，保留 creating 並以 UUID topic 復原。ID 已保存但權限完成失敗，保留 open 與同一 ID；此處 open 代表已登記頻道，並不證明權限完成。回覆錯誤且不重新 POST；`/recover` 可再次套用私人權限。任何網路不明結果都不自動刪頻道或釋放鎖。

Role／Member 審查：建立清單使用明確 `OverwriteType.Role=0` 與 `Member=1`；Student 不在 overwrite 中。Developer／Student 角色存在、非 managed、非 Administrator 並低於 Bot 的檢查保留，失敗分別回報 `bot_below_developer`／`bot_below_student`。Bot 使用實際登入者 member，不使用 Bot role ID 當 member ID；owner 在建立前重新確認成員資格。這些前置錯誤只回報固定分類，沒有 ID／角色名稱。分類有效權限不足分為 `category_missing_view`、`category_missing_manage_channels`、`category_missing_manage_roles`、`category_missing_basic`。

離線測試使用真正的 discord.js 序列化函式與 Mock REST，驗證原始清單觸發模擬 50013、修正版的型別與權限字串、初始隱私、持久化順序及復原。Mock 證明程式符合所建模的官方限制，不能代替真實 Discord 驗收。

### 待人工核准的真實 API 驗收計畫（尚未執行）

- 第一階段僅讀取 guild 角色、Bot member 與指定 category 的有效權限；只記錄通過／失敗分類，不記錄 ID、Token、使用者資料。確認 Developer／Student 與 Bot 的角色階層及 Bot 無 Administrator。
- 第二階段在獨立測試 guild、獨立測試 DB，以測試 Student 建立一張票：驗證一次 POST 後一次權限 PATCH，學生 A 與 Developer 最終可見、學生 B 不可見，重點按鈕不再 POST。不得為測試而移除私人覆寫或授予 Administrator。
- 第三階段在測試環境模擬第二步失敗與重啟，確認同一 ID 可復原。測試頻道刪除另需明確授權，不自動清理。
- 正式伺服器測試須另外核准，使用沒有 active ticket 的測試帳號，最多建立一張票。不要使用現有兩筆 creating 的學生、不要執行 release，也不要手動改 DB。正式 `npm start` 會自動 reconcile，可能修改既有工單及頻道，亦須事先核准，不能當作唯讀驗證。

參考：[Discord permissions](https://github.com/discord/discord-api-docs/blob/main/developers/topics/permissions.mdx)、[Interaction acknowledgement](https://github.com/discord/discord-api-docs/blob/main/developers/interactions/receiving-and-responding.mdx)、[discord.js](https://discord.js.org/docs/packages/discord.js/14.27.0)。
