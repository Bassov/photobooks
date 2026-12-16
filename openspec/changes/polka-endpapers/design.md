## Decisions

1. The Cover door cannot open `EndpaperSheet`, `EndpaperBar`, `EndpaperPhotoView` here (T6: `SpreadPaper.css`,
   `paperSrc`; app tsc: `EndpaperBar.tsx:25`, `PhotoInFrame.tsx:455`; fixes off limits). As P34d did for
   `CoverPhotoView`, `EndpaperScreen` draws them in their `pk-end*` classes from open parts: `Toolbar`, `Pager`,
   `ToolbarRule`, `Picture` (`kit.ts`), `BarSwitch`, `TableNote` (`kitCover.ts`), `PhotoBar` (`kitFrame.ts`).
   `endpaper.css` copies the kit's rules; tokens only the kit's (`--r-paper`, `--shadow-lifted`, `--ink`,
   `--on-ink`, `--yellow`, `--font-ui`), none new; the tint is inline (core `tintOf`). `ui-review` runs on it.
2. `endpaperModel.ts` is pure: tint, words, `same` (back + same → front's paper), the kit's `sheetPlace` on the
   book's trim, the stored crop read against the sheet (2 × trim W by trim H) via `coverModel`'s `kitCrop`
   (exported with `ratioOf`).
3. `useEndpaperPhoto` mirrors `useCoverPhoto` with `setEndpaperCrop` (a drag or zoom = one step) and `useCoverDrop`
   on `.pk-endsheet-paper`. Replace stays a local toggle: `state/replace.ts` has no endpaper target (gap).
4. Pager: Previous and the front's Next are stand-ins until P36b; the back's Next is off.

## Touch-set & Test Plan

- Files: `src/polka/editor/slots/Endpaper.tsx`, `src/polka/cover/EndpaperScreen.tsx`,
  `src/polka/cover/endpaperModel.ts`, `src/polka/cover/useEndpaperPhoto.ts`, `src/polka/cover/endpaper.css`,
  `src/polka/cover/coverModel.ts`, `e2e/polka-endpapers.spec.ts`.
- Tests: `src/polka/cover/endpaperModel.test.ts` (N1 tints, words, same, crop), `useEndpaperPhoto.test.ts` (drop,
  crop step, Remove + toast + undo, switch one step), `EndpaperScreen.test.tsx` (N1–N3, N5 via
  `spreadPlacedIds`), `src/polka/editor/slots/Endpaper.test.tsx`; e2e vs the kit page, `test.fixme` until P36b.
