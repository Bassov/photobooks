# design-r101-layouts-row

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r101-layouts-row
Status: done

## Scope

- [ ] Round 101 M300: Esc with the Layouts sheet open closes only the sheet; the focus goes to `All layouts`; the
      spread stays open. Leaving the spread closes the sheet, so the next spread opens without it.
- [ ] M301: the layouts row under the spread offers only the sheet's ten layouts, under their sheet names, those that
      suit the spread's photos (Spec rd-prod-w2-2); no `2-up` / `4-grid`.
- [ ] M302: the layout in use is always in the row and pressed, also after `Shift ]`.
- The sheet's order stays (count ascending; an Owner question is open on it). Code: `src/polka/editor/layouts/**`,
  unit tests, `e2e/polka-layouts-row.spec.ts`. Lanes off limits: `uikit/**`, `src/polka/editor/frame/Bar*`,
  `barModel*`, `src/polka/settings/**`, `src/polka/start/**`, `src/shelf/**`, `src/polka/editor/masters/**`,
  `src/core/spreadParent.ts`, `src/core/text/**`, `src/polka/sample/**`, `src/polka/plan/**`.
- **Done when:** Esc on the open sheet: sheet gone, spread still open, `document.activeElement` is `All layouts`. Row
  tiles on page 1 and pages 2–3 all carry names from the sheet's ten; after each of two `Shift ]` exactly one tile is
  pressed and it is the layout in use. typecheck, deps, knip, lint, stryker ≥85 on touched files,
  `pnpm test:e2e:changed:quiet` green.
- **Browser check:** `/?ui=polka`, the sample in Arrange: pages 2–3's row reads names of the sheet's ten, the one in
  use pressed; `Shift ]` twice keeps one pressed tile; `All layouts`, then Esc: the sheet closes, the spread stays.
