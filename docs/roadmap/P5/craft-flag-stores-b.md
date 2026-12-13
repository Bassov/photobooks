# craft-flag-stores-b

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item craft-flag-stores-b
Status: done

## Scope

Craft review step 7, part 2 of 3 (Owner 2026-12-13): six more simple "flag store" modules move onto the helper `src/editor/flagStore.ts` (`createFlagStore`, #1077). Pure restructure, kind cfix: no behaviour, UI or design change; product code only (`src/**`). `flagStore.ts` and its test are used, not edited; part 3 modules and live lanes stay untouched.

- [ ] `bookSettingsSelection.ts`, `endpaperSelection.ts`, `coverSelection.ts`, `cropMode.ts`, `templatePreview.ts`, `galleryRemoveRequest.ts` use the helper, module by module, with every exported name and signature kept (callers untouched); extra behaviour (cover's clearing of Book settings / endpaper, crop mode's asset check and book-store exit, gallery remove's always-notify and remove side effects) stays on top of the helper
- [ ] each module keeps its notify semantics: equal values stay silent where they are silent today; gallery remove keeps notifying on every request / confirm
- **Browser check:** N/A (no UI change); the existing cover / endpaper / book settings / crop / layout picker e2e specs are the check
- **Done when:** the six modules use the helper (or the PR names the excluded ones with a reason) and their total line count drops (before/after in the PR); all existing unit and e2e tests green with no test changed except where a test reached into a removed private; no new test pins the old shape
