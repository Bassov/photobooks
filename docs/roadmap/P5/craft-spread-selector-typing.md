# craft-spread-selector-typing

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item craft-spread-selector-typing
Status: done

## Scope

Craft review step 5 (Owner 2026-12-13; review comments 10 and 13): one spread-view selector constant and one `isTypingTarget`, so the editor's gesture and key modules stop carrying private copies that drift apart. Kind cfix, product code only (`src/**`); no keymap / interaction mode (step 9), no typed hit-testing (step 10), `installEditorKeys` stays in `galleryDrop.ts`; files in other lanes are left for later and listed in the PR.

- [ ] One exported spread-view selector next to `src/render/SpreadView.tsx`; every private `SPREAD_SELECTOR` copy and inline `[data-testid="spread-view"]` string in `src/` (non-test) imports it; no other selector changes
- [ ] `src/editor/isTypingTarget.ts` is the only typing-target predicate (union of the deliberate cases: typing inputs, textarea, select, contenteditable and its descendants); `galleryDrop.ts` and every other caller use it; the PR body lists each caller and whether its answer changes
- **Browser check:** N/A (no UI change); the existing keyboard / gesture e2e specs are the check
- **Done when:** `git grep` finds 0 copies of the selector string outside tests and the defining module (before/after count in the PR); exactly one typing-target predicate in `src/`; `isTypingTarget.test.ts` covers input types, textarea, select, contenteditable, a child of a contenteditable, a button and null; existing unit and e2e tests pass unchanged or the PR names each changed assertion and why; `pnpm test:e2e:changed:quiet` green
