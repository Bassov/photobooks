# polka-kit-masters-types

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-masters-types
Status: done

## Scope

`[prep]` KM1 of `rd-prod-w4` (spec §3 KM1 row and the Done line under the table; §9 lanes table; lane
`kit-masters`). Merged before it: KD1 (`uikit/src/design/types.ts`). No pixel or text change: every kit page and
scenario paints and reads as today; no baseline renewed. Only `uikit/src/masters/**`. Off limits: `src/**`,
`scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `uikit/src/{design,book,settings,shelf,ui,finish}/**`,
`uikit/scripts/qa.mjs`. D8: no interface-size checks; D9: no Cyrillic gaps raised.

- [x] New `masters/types.ts`: `Master` (`letter`, `name`, `grid?`, `same?`, `numbers?`, `texts?`), frame and grid
      types from `design/types`; `demo/masters.ts` re-exports it.
- [x] New `masters/words.ts`: `deletedSentence`, `keptSentence`, `hiddenSentence`, `followSentence`,
      `guideHiddenSentence`, `thingOf`, `changedWord`, `pageWord`, the click, own and guide-own sentences of
      `ItemDemo.tsx` and the default-moved sentence of `TagDemo.tsx` as functions; unit tests for each (singular /
      plural, each branch).
- [x] `demo/changeWord.ts` moves whole to `masters/changeWord.ts`; `demo/useMasterCarry.ts` moves whole to
      `masters/CarriedMaster/useMasterCarry.ts`; `MasterTagButton.tsx`, `TagMenu.tsx` take `Master` from `../types`.
- [x] `types.ts`, `words.ts`, `changeWord.ts` import nothing from `demo/`, `scenarios/`, `sample/`, `book/demo/`,
      `frame/demo/`; no inline copy of the moved sentences left in `ItemDemo.tsx` / `TagDemo.tsx`.
- **Browser check:** none beyond the kit masters e2e below (no pixel or text change).

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
- Unit tests for the word functions.
- Kit masters e2e that `git grep -l` in `e2e/` finds for the changed demo files pass unedited.
- `pnpm uikit:build` green; PR body lists each Spec KM1 line and how it is met.

## Done note

- The sentences with a bold part (`clickSentence`, `ownSentence`, `guideOwnSentence`, `defaultMovedSentence`) come
  as `Bold` (`lead`, `bold`, `tail`); `masters/demo/bold.tsx` draws them with the middle part in `<b>`, so the
  status line reads and is marked up as before.
- No old-path shims: every caller of the moved modules imports the new path; `demo/masters.ts` re-exports `Master`
  for its many callers. `changeWord.test.ts` stays in `demo/` (a moved test trips the ratchet), importing
  `../changeWord`.
- Kit masters e2e (13 `kit-next-masters-*` specs, 65 tests) and `kit-next-widths` (177) pass unedited.
