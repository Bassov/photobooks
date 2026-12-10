## Decisions

1. `useSheet` takes the spread's own arrangement as `SheetHeld.custom` (BookDemo: `customOf` while nothing is taken and no template is tied) or `SheetStart.custom` (scenario 11). While set, `pressed` is null on both tabs.
2. `Save as template` keeps `savedFrames(custom, shown)`: the Custom layout's frames are `ownFrames` (Design's `made.layers[].box` per slot), the real boxes. Pure, exported for the unit test.
3. The tie: after that save, `held.own(t)` (BookDemo `tie`) or the sheet's own `ownTied`. `pressed` = the tied template while it exists; `sheet.tied` names the bar's own tile (rename follows, delete ends it). Leaving Arrange clears BookDemo's tie. A layout taken while tied gets no `layout-gone` toast.
4. Scenario 11 runs in `SheetDemo`; `BookStart.ownName` carries the sheet's tied name to its bar.
5. `.pk-lsheet-acts[data-own]` gap 10, button `margin-left: auto`; tile `.pk-lsheet-own` `role="img"`; kit tokens only (`--ink`, `--ink-2`, `--surface`, `--hair`, `--font-mono`); `uikit:qa:quick` covers the kit.

## Touch-set & Test Plan

| File                                                               | Why                                     |
| ------------------------------------------------------------------ | --------------------------------------- |
| `uikit/next/src/book/demo/useSheet.ts`                             | custom, tie, savedFrames                |
| `uikit/next/src/book/demo/custom.ts`                               | `framesWord`                            |
| `uikit/next/src/book/LayoutsSheet/LayoutsSheet.tsx`                | Custom line                             |
| `uikit/next/src/book/LayoutsSheet/LayoutsSheet.css`                | its rules                               |
| `uikit/next/src/book/demo/BookDemo.tsx`                            | tie, tile name                          |
| `uikit/next/src/book/demo/SheetDemo.tsx`                           | `ownName`                               |
| `uikit/next/src/book/scenarios/layouts-shuffle/10-custom-sheet.ts` | scenario 11                             |
| `uikit/next/src/book/demo/custom.test.ts`                          | unit: saved boxes = `made.layers` boxes |
| `e2e/kit-next-book-custom.spec.ts`                                 | e2e: scenario 11 values, `#/demo`       |
