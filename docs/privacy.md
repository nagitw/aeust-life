# 隱私與資料生命週期

## V0.1 本機狀態

表單不要求登入、學號、姓名、電話、Email、位置或學校密碼。只有 UUID、類型、內容與 UTC 時間入資料庫。不使用分析追蹤、第三方字型、cookie 或瀏覽器 localStorage 保存回饋。

前端失敗時只保留目前頁面記憶體中的輸入；重新整理會失去內容。成功後清空。匿名回饋不公開顯示，不能個別回覆。請勿在自由文字輸入個資。

離線 adapter 寫入 `.local/feedback.sqlite`，Wrangler 寫入 `.wrangler/` 的本機資料。兩者是不同資料庫，切換不會自動移轉。只有開發者本機可見，本機回饋不會傳給 Nagi 或雲端。

## 正式部署前必須確定

- 指定資料管理者與私人聯絡管道。
- 明確保存期限（建議從 90 天開始評估，但目前**未實作自動刪除**），包含備份與基礎設施日誌。
- 建立到期清除、誤填個資刪除與事故處理程序；定期確認清除實際執行。
- 限縮 Cloudflare 帳號與 D1 管理權限，不讓回饋內容出現在公開 Issue／log。
- 揭露 Cloudflare 的連線資訊處理、可用的地區設定與適用隱私條款。
- 更新網站回饋頁的公開隱私說明，完成後才開放一般學生送出。

本文件是開發期行為與待辦紀錄，不宣稱已完成正式服務的法律／隱私審查。

## Pilot governance draft — awaiting school decisions

Data inventory: feedback UUID or challenge-v1 SHA-256 identifier, category, free text and UTC creation time in D1; IP is used transiently for coarse limits, not stored by application. Turnstile processes challenge/connection signals at Cloudflare; Discord processes ticket conversations under its own service policies. Bot SQLite stores operational IDs/states/claims/audit metadata; optional WebStore is not wired to production. Platform logs/backups have separate retention and access boundaries.

Account deletion: website accounts do not currently exist. For mistaken feedback personal data, an appointed private contact must assess and delete the minimum matching records and backup lifecycle, with identity verification that does not require publishing sensitive content. Do not promise individual retrieval without an established secure request mechanism. Bot ticket closure deletes the Discord channel but does not automatically delete all platform/account metadata.

School must approve controller/operator identity, purpose/legal basis and required notice, contact, exact retention for each store/log/backup, deletion executor, minors/process requirements, incident ownership and moderation appeals. Until these decisions and public notice are approved, do not open unrestricted real-student collection. Proposed durations in older notes are suggestions, not adopted policy.

Terms draft for school review: pilot information can be incomplete; verified sources and marked demos must be distinguished; do not submit credentials/personal data, harassment, unlawful content or impersonation; appointed moderators need a documented review/appeal process; third-party Discord/Cloudflare use must be disclosed. Ownership, formal operating responsibility and enforceable final terms remain undecided. This draft is not legal advice or an ISO certification/compliance claim.

Legal reference checked 2026-11-30: [Taiwan Personal Data Protection Act](https://law.moj.gov.tw/LawClass/LawAll.aspx?PCode=I0050021), particularly collection notice and correction/deletion obligations. School counsel must check applicable effective provisions and institutional roles; this engineering draft does not establish legal compliance.

## Phase II technical enforcement delta
Demo-only retention parsing defaults disabled and requires explicit integer days; school-approved live retention is still pending. New additive staging migration defines330-second challenge tombstones so privacy deletion removes text without enabling immediate token reuse, and pseudonymous admin audit metadata without contents or tokens. Local Demo control-plane deletion/review/retention requires a server-validated Demo admin session and writes audit transactionally. These are executable synthetic/local controls, not a production authorization or scheduled D1 retention service. Formal school-account deletion and backup/platform retention remain subject to identity/contact/policy decisions in phase-2-blockers.md.
