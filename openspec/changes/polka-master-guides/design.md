## Decisions

1. A master's guide is the engine's `viewGuides` layer `parent` on the spread; hidden and copied ones are not
   there, so a hidden guide neither draws nor catches. Wave 3's `GuidesLayer` keeps drawing it locked.
2. `useGuideItem` takes native `contextmenu` and Ctrl / ⌘ Shift `pointerdown` on a master guide's strip on
   `.pk-design-table` in the capture phase (`stopImmediatePropagation`): the first opens the guide menu, the
   second dispatches `overrideParentGuide` and hands the copy to wave 3's exported `grabGuide`. `useGuides.ts`
   is not edited: a plain press stays `Guide locked`, its `removeOp` hides the master's guide on the ruler.
3. The menu is P33a's `ItemMenuAt` (in `ItemsLayer.tsx`), changed to take `at`, `kind`, `label`, `onAction`,
   `onClose`; rows `itemRows('master')`. No new tokens; no `design/menu/**` file touched; `ui-review` before push.
4. Override flashes `guideOwnSentence` on the status line; Hide toasts `guideHiddenSentence` with `Undo`.
5. `GuideItems` mounts beside `ItemsLayer` in `design/slots/MasterItems.tsx` and draws only the menu.

## Touch-set & Test Plan

- Files: `src/polka/editor/masters/items/useGuideItem.ts`, `src/polka/editor/masters/items/useGuideItem.test.ts`,
  `src/polka/editor/masters/items/GuideItems.tsx`, `src/polka/editor/masters/items/GuideItems.test.tsx`,
  `src/polka/editor/masters/items/ItemsLayer.tsx`, `src/polka/editor/masters/items/useItemMenu.ts` (`sayLine`
  exported), `src/polka/editor/design/slots/MasterItems.tsx`, `e2e/polka-master-guides.spec.ts`.
- Tests: unit — lookup, Override / Hide, status, toast, Ctrl Shift press, right click, no master guide. e2e — I5,
  I7, I9 guide part; hidden guide paint via `paintProbe`.
