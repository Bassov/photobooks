# craft-selection-union-b

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item craft-selection-union-b
Status: done

Craft review step 8, part b (comment 2, section 6 A; the verifier's "union is incomplete" note). Part a made `src/editor/editorSelection.ts` one tagged union `none | frames | cover | endpaper | book`. Here crop mode joins the union, the Inspector reads it through fewer subscriptions, and the caller clears part a left dead go.

## Scope

- [ ] Crop target without a selected frame is part of the union: crop rides on `none` (double-click drops the selection) or on `frames` holding only the crop frame; `cropMode.ts` keeps its exported API as a view.
- [ ] Behaviour change only where the old state was invalid: crop with a cover, an endpaper, Book settings, another frame or several frames selected ends crop mode (named in the PR body).
- [ ] The gallery's multi-asset list (`gallerySelection.ts`) stays a separate store; the reason goes in the PR body.
- [ ] Unit test: the part a order matrix over every pick incl. crop (N×N orders leave exactly the last one).
- [ ] `Inspector.tsx` raw `useSyncExternalStore` calls in the panel body before the panel memo: 6 → ≤4 (crop key folds into the union selector; tab + picked parent into one snapshot).
- [ ] Redundant `setCoverSelected(false)` clears before another pick removed in `EndpaperRow.tsx`, `placedJump.ts`, `EditorTopBar.tsx`.
- [ ] e2e: crop mode open, Book settings opened from the keyboard → crop chip gone from paint (hit stack + pixels), and closing Book settings does not bring it back.
- [ ] ≤6 product source files besides tests; the Masters tab context as a union case is the next item, `craft-selection-masters`.
- **Browser check:** double-click a filled frame (crop chip), focus the book title and press Enter: Book settings in the Inspector, no crop chip; Enter again: no crop chip.
