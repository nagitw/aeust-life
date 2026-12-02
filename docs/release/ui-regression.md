# UI regression report

Sources: fetched main 1bcfa41, preserved dirty snapshot and integrated release branch. Full separate AI Agent source attribution remains unknown. Additional ticket-bot/.dorm-v2 contains an unconnected partial Housing data/test fragment, no runnable app manifest; preserved but not presented as another deployed site or silently integrated.

## Actual measurements
| Version | Captures | Overflow / missing routes |
|---|---:|---|
| main | 99 | Home exceeds viewport by 136/81/70/30px at 320/375/390/430; housing returns 404 at all nine widths |
| preserved dirty version | 99 | Home exceeds by 36px at320 and7px at390; all11 tested routes present |
| orbit fix | 99 | No document overflow; no script errors |
| final light | 99 | No document overflow or missing tested route; no script errors |
| final dark | 99 | No document overflow or missing tested route; no script errors |

Nine widths: 320,375,390,430,768,1024,1280,1440,1920; height960, deviceScaleFactor1, headless Edge. Eleven routes include home/explore/events/clubs/hangouts/food/marketplace/housing/feedback/roadmap/about. 404 artifact is separately checked; there is no real event-detail record to count as a verified published detail route.

Root causes: main lacked minmax/min-width constraints in hero grid; prior local fix handled that but fixed-width transformed decorative orbit still extended document bounds. Local orbit dimensions now depend on their containing block; no global overflow-x:hidden was added.

Shared semantic surface/field/notice/focus/error/success tokens retain the existing visual language. Dark scheme follows OS preference. Original pastel illustrations/callouts keep dark graphic ink. Card/field hardcoded whites and accent text colors now use the same tokens.

Axe initially reported actual ARIA/contrast issues; they were fixed, not disabled. Adding WCAG2.1 A revealed visible-label mismatch in brand and disabled hangout buttons; these were corrected. Final follow-up reports must be read for exact pass status.

## Reproduction / limits
`node scripts/capture-release-ui.mjs frontend/pages-dist/aeust-life LABEL` creates screenshots/report. VISUAL_COLOR_SCHEME=dark selects dark. VISUAL_A11Y=1 checks WCAG2 A/AA and2.1 A/AA at375/1440, with focused home skip link. VISUAL_BASELINE_REPORT compares exact PNG SHA-256 for captured pairs and requires matching browser version/scheme; VISUAL_WIDTHS can limit focused reruns. Baseline differences do not auto-update or auto-pass.

Evidence is under ignored .local/release-ui, not committed as student-facing product content. Exact-byte comparison is intentionally strict and machine/browser dependent; it is not perceptual cross-browser acceptance. CI generates/upload synthetic evidence with layout/axe gates but cannot compare Windows baselines to Linux Chromium. School visual review, real Safari/Chrome/assistive-tech and device acceptance remain pending.

Homepage dark375 screenshot actually inspected after token changes; original light320 overflow screenshot also inspected. Capturing all other images does not mean every image received manual review.

Final follow-up result: acceptance-light and acceptance-dark each22/22 layout/hash checks PASS, with0 selected WCAG2 A/AA and2.1 A/AA violations at375/1440. Persistent hash manifests are docs/release/visual-baselines/{light,dark}.json; original PNGs remain in the ignored evidence artifact. Matching hashes prove unchanged pixels for tested pairs after semantic-label fixes, not manual review of every screenshot.

## Public route inventory update — 2026-12-02

The public roadmap page has been retired; the current visual capture route set contains ten routes and excludes `roadmap`. The eleven-route measurements and light/dark baseline manifests above are retained as historical development evidence and are not the current public route inventory. Cloudflare Pages redirects both `/roadmap[/]` and `/aeust-life/roadmap[/]` to `/aeust-life/`.
