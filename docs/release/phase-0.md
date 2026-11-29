# Phase 0 — provenance and integration evidence

## Sources
| Source | Reference | Evidence / limitation |
|---|---|---|
| origin/main | 1bcfa41 | fetched during this run; committed reference |
| original dirty tree | audit/production-readiness + 100 file paths | preserved locally; contains EventGuide, FoodGuide, Hangouts, PassItOn and ticket-bot |
| events branch | origin/feature/events-v0.3, 1e9e6bd | three commits beyond common ancestor 1bcfa41; only three added paths |
| existing Kilo worktree | pentagonal-fisherman, detached 1bcfa41 | clean; no distinct UI changes in worktree |

No evidence establishes a separate complete GitHub AI Agent version. Need its branch/commit/repository/deployed URL if different from the available events branch. Do not infer authorship from tool names.

## Provisional base
Retain current dirty snapshot on top of main because it has additional existing features and tests. Stability selection remains provisional until browser evidence. Do not merge events branch wholesale: its events/index.astro imports ../layouts/Layout.astro and ../data/events, inconsistent with its nested directory. Existing version routes /events through [topic].astro and EventGuide; detail page and data model already differ.

`git diff <ref>` omits untracked files: apparent deletions in that output are not evidence that the preserved snapshot lacks them. Compare physical snapshot files and git show explicitly.

## Feature inventory
Status PARTIAL means implementation exists but full release acceptance has not passed.
| Feature | Status | Evidence |
|---|---|---|
| Home, Explore, About, Roadmap | PARTIAL | built routes; browser checks pending |
| Clubs | PARTIAL | 47-record unit tests PASS; browser pending |
| Events | PARTIAL | static empty verified inventory; filtering/date unit tests PASS; no registration backend |
| Food | PARTIAL | existing data/filter tests PASS; browser pending |
| Hangouts | PARTIAL | explicitly marked examples; no publishing backend verified |
| Marketplace | PARTIAL | empty real inventory; no transaction backend verified |
| Housing | PARTIAL | additional existing route retained |
| Feedback | PARTIAL | Worker/API unit tests PASS; D1 and browser recheck pending |
| Website accounts | MISSING | no website auth implementation found in inspected routes/API |
| Website administration | MISSING | no website admin routes/RBAC found |
| Discord Ticket Bot | PARTIAL | existing Node/SQLite bot, setup/reply/close/recover; current tests pending |
| Raspberry Pi deployment | BLOCKED | no device access or on-device evidence |

## UI comparison
Canonical current design source: frontend/src/styles/global.css and docs/design-system.md. Preserve paper/ink/accent palette, typography and existing shell. Light scheme exists; dark mode not implemented. Do not introduce a third visual system.
Actual screenshot comparison and responsive findings pending. Nine required widths: 320,375,390,430,768,1024,1280,1440,1920. Baselines are evidence captures until reviewed; capture alone is not a passing visual regression suite.

## Recovery
Original checkout remains on audit/production-readiness. Backup at original checkout .local/pilot-backup-20261130 includes tracked.patch and BASE_COMMIT.txt plus copied changed/untracked files. Backup may contain source-specific private files; it is ignored and must not be uploaded. No secrets were intentionally read or printed. Preserve this backup; any destructive restore requires explicit approval.

## Additional preserved fragment
During full untracked-file inspection, ticket-bot/.dorm-v2 was found containing HousingGuide, housing/topics data and housing tests. It has no runnable package/app manifest. Its component mirrors the existing guide apart from subsequent token edits, while housing.ts is an unconnected source-backed empty-inventory/filter experiment. It remains untouched in the original backup/worktree and excluded from the reviewed release source snapshot until its intended integration is established. It is not evidence of a complete second website.

## Integration decision after measured comparison
Select the preserved dirty snapshot as base: all11 routes exist and its inherited hero-grid fix already reduced main's mobile overflow. The new orbit fix removes the remaining two measured failures. Remote branch sourceUrl attribution is preserved as an optional credential-free HTTPS source field/detail link with failing→passing tests; broken nested index imports are not merged.
