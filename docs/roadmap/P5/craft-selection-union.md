# craft-selection-union

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item craft-selection-union
Status: done

Craft review step 8, part a (comment 2, section 6 A): "what is selected" in the editor becomes one tagged union in one store instead of singletons that clear each other by caller order. Cover with endpaper, Book settings with frames: unrepresentable after this item.

## Scope

- [ ] New store `src/editor/editorSelection.ts` (on `createFlagStore`) holding `none | frames | cover | endpaper | book`; `frames` carries what `frameSelection.ts` holds. Room for part b (crop target without a frame, Masters tab context, gallery multi-asset list), not built here.
- [ ] `coverSelection.ts`, `endpaperSelection.ts`, `bookSettingsSelection.ts` and the kind part of `frameSelection.ts` are thin views over it with the same exported API; setting one kind replaces the other.
- [ ] Selector hook `useEditorSelection(select)` re-renders only on its slice; `Inspector.tsx` reads the union with one switch.
- [ ] Behaviour change only where the old state was invalid: Book settings opened from the top bar drops the frame selection (named in the PR body).
- [ ] Unit test: every pair of kinds set in sequence leaves exactly the last one (all 5×5 orders).
- [ ] `Inspector.tsx` selection subscriptions ≤4 (9 before).
- [ ] e2e: frame selected, open Book settings from the top bar → no frame selection handles painted on the spread, Inspector shows Book settings.
- [ ] ≤6 product source files besides tests; caller clean-ups past that are listed as part b in the PR body.
- **Browser check:** select a frame, click the book title: handles gone, Book settings in the Inspector; click the cover / an endpaper row: the canvas and Inspector follow.
