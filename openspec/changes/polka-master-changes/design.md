## Decisions

1. One source: `masters/items/changes.ts` `spreadChanges(book, spreadId)` builds the kit's `changeRows` (via
   `kitMasters`), cached per book and spread (WeakMap). The section's rows, the tag's `changed` (`TagHost`) and P31b's
   kept count (`copiesOf` → `keptCount`: rows but hidden) read it.
2. Order: the master's texts top first (the engine's `parentChanges` order), then its page numbers (`-pn-l`, `-pn-r`),
   copies of gone items after; guides down first then across, by place. Row id = the master's item id, so
   `resetParentItem` takes it as is.
3. Words: the copy against the master's item by `changeWord` (rect, `rotationDeg` → moved; content JSON, `styleId`,
   `align` → edited). A page number's master look is the folio as the copy starts (`{page}`, caption, single page
   shifted). Guides `guideWord` on `offsetMm`. With the master's numbers off a page number is not listed.
4. Row line: a tiny flag store in `changes.ts` (`showChange` / `useShownChange`) fed by the kit's `onShow`;
   `ItemsLayer` sets the kit's `live.lined` to the drawn box whose `parentItemId` is the row's (the copy). The section
   clears it on unmount.
5. `Reset to master`: `resetSpreadToParent`, toast `followSentence` with `Undo` (`undoBook`).

## Touch-set & Test Plan

- Files: `src/polka/editor/masters/items/changes.ts` (+ test), `masters/SectionHost.tsx` (+ test),
  `masters/TagHost.tsx` (+ test), `masters/useApplyMaster.ts` (+ test), `masters/items/ItemsLayer.tsx` (+ test),
  `e2e/polka-master-changes.spec.ts`.
- Reuse: kit `changeRows`, `changeWord`, `guideWord`, `followSentence`; `createFlagStore`; `say` / `undoBook`.
- Tests: unit per file above; e2e I4 (order, words, 24 px rows, tag count, reset + focus, line by screenshot diff,
  Reset to master + Undo, kept count on a master change).
