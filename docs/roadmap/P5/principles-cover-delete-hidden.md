# principles-cover-delete-hidden

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item principles-cover-delete-hidden
Status: done

## Scope

Principles "New" defect 1 (Owner 2026-12-13): with frames selected on a spread, clicking the Cover row selects the cover but may leave the frame selection; Delete then removes the frames of a spread that is no longer on screen. Craft step 8 (selection union, #1100) may already have fixed it: prove it either way.

- [x] Reproduce first: an e2e opens a book, selects 2 frames on spread 2, clicks the Cover row in the spreads panel and presses Delete; spread 2 keeps its frames. Also the reverse path (cover selected, then a spread). PR body says whether it was red on `main`.
- [x] If red: fix at the cause (selecting the cover goes through the selection union and clears the frame selection), not a guard in the key handler. PR body lists every caller that selects cover / endpaper / master context as fixed or not affected.
- [x] If green on `main`: the e2e lands as the regression guard and the PR body names the change that fixed it.
- **Done when:** new e2e (≥2 cases) green; frames removed from a hidden spread by Delete after selecting the cover: 0; `pnpm test:e2e:changed:quiet` green.
- **Browser check:** the new e2e drives the real editor (spreads panel click + Delete key).
- **Hard nos:** no design changes; no data migration; lane boundaries from the brief (`EditorFrame.tsx`, `installEditorChromeKeys*`, `installEditorToolKeys.ts`, `interactionMode*`, `frameGesture.ts`, `usePasteboardCamera.ts`, `bookStore.ts`, `photoRootSession.ts`, `previewAspect*`, `src/project/**`, `src/assets/**`, `uikit/**`).

## Done note

Green on `main`: `e2e/principles-cover-delete-hidden.spec.ts` (Cover row, Endpaper row, reverse path) lands as the regression guard. With `src/` at cb9b9ec8 (before #1095 craft-selection-union) the Cover and Endpaper cases were red: Delete left the hidden spread with 2 of 4 frames. #1095 fixed it: `setCoverSelected(true)` / `setEndpaperSelected(side)` replace the one editor selection, so the frame set is gone before Delete. No `src/` change.
