# 視覺設計系統

主要來源：`frontend/src/styles/global.css`。Tailwind 4 的 `@theme` 同時產生 utility tokens；元件以語意 class 表達可讀的視覺組合。

| Token | 值／用途 |
|---|---|
| paper | #f6f4ec 淺色紙白；深色 #171c17 |
| ink | #242821 淺色墨色；深色 #edf0e7 |
| muted | #65695f 淺色次要說明；深色 #b7c0b1 |
| accent | #ef502f 主按鈕／裝飾；語意文字依主題調整對比 |
| lime | #d7eb87，生活橫幅與選取狀態 |
| purple | #ded6ee，輔助貼紙與人物卡 |
| line | #d6d7cc 淺色分隔線；深色 #465244 |
| surface / field / soft | 卡片、表單與柔和區塊共用語意層，隨主題切換 |

- 字體：系統繁中字型堆疊，不下載字型；monospace 用於小型英文索引。
- 字級：流動式編輯標題，首頁 h1 上限 5.7rem；手機縮放，正文 line-height 1.75–2。
- 間距：4/8/12/16/24/32/48/64px 為基礎；section 使用 clamp(3.5rem,7vw,6rem)，最大內容宽 1200px。
- 按鈕：最小高度 48px、實色、1.5px 框；hover 小幅位移、鍵盤明確 outline，disabled 禁止重複送出。
- 卡片：12px 圓角、語意細框與柔和互動陰影；圖形標誌與文字狀態，不僅靠顏色辨識。
- 導覽：桌面橫向，窄螢幕分列；主題選單維持 44px 觸控高度，不依賴 JavaScript hamburger。
- 表單：原生 label/fieldset/legend/radio，aria-describedby、live status、字數計數。Honeypot 不進 tab order。
- 空狀態：說明未開放原因、下一步與回饋入口，不顯示假資料。
- 斷點：Tailwind sm 640／md 768／lg 1024；版面另在 1100px 與 380px 調整卡片和裝飾。
- 動效：只用短 transition；`prefers-reduced-motion` 關閉。無自動輪播／閃爍。

自製 CSS 票券、幾何圖形與 favicon，沒有學校標誌或第三方圖片。實際手機／平板／桌面與讀屏 QA 仍需依 verification.md 完成，不能僅憑 CSS 宣稱全面無障礙相容。

## Themes and Turnstile
Use the shared `system`, `light`, and `dark` selector on every page. `frontend/public/theme-init.js` applies the stored preference before first paint; `frontend/src/scripts/theme.ts` handles changes, OS updates while in system mode, cross-tab storage events, and the browser theme-color metadata. Preferences are stored locally under `aeust-life-theme`; storage failures are announced while the current-page theme still applies. Semantic paper/ink/surface/field/notice/focus/error/success tokens in `global.css` are selected with `data-theme`. Pastel illustrations intentionally retain graphic ink for contrast.

Turnstile widgets receive the effective explicit `light` or `dark` theme. If that effective theme changes, the old widget is removed and a fresh challenge is required; challenge tokens are never reused across the theme transition. This only changes presentation and retains the backend's existing verification, session, CSRF, RBAC, rate-limit and replay-protection requirements.

Existing product has no sidebar, modal/dialog, toast or table workflow. Do not add unused components to claim coverage: future components must use shared surfaces/borders, 48px actions, visible focus, named labels and appropriate native semantics; dialogs need focus containment/restore, Escape, labelled title and intentional stacking. Loading/empty/error states must remain textual and accessible. Prefer grid minmax(0,1fr), flex min-width:0 and local table scrolling; never blanket document clipping.
