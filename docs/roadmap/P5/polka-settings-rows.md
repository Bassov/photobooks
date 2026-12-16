# polka-settings-rows

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-settings-rows
Status: done

## Scope

P43c of `rd-prod-w7` (spec §2 "Places not built yet", §8 P43c, §9 Files table). Lane `settings`, last in the
wave, after P43a, P43b, P44b, P45b, P45c. D8 override: no interface size. Three one-line edits turn the Settings
entry points on; `?ui=polka&settings=<section>` then stays a test seam only.

- [ ] `src/polka/start/StartFrame.tsx`: `settings` leaves `OFF_ROWS`; the row calls `open(undefined, "books")`.
- [ ] `src/polka/editor/frame/barModel.ts`: `settings` leaves `MORE_OFF`; the editor's row calls
      `open(undefined, "book")` (`shortcuts` stays as is).
- [ ] `src/polka/finish/shows.ts`: `settings:hosting` → `open("Hosting", "book")`; Finish's `Connect hosting` and
      `Open Hosting settings` turn on.
- [ ] Their unit tests and the minimal hook-up to the Settings `open` (only files no open PR edits).
- [ ] e2e `e2e/polka-settings-rows.spec.ts` at 1440 × 900: M1 each row opens Settings and Back returns with focus
      on its "…" button; M2 from Finish the sheet closes and Hosting is open; Back returns to the book, and Finish
      opened again shows the card by the key's state; M3 rows of items not merged yet are skipped and named in
      the PR.
- **Browser check:** `?ui=polka`, Start "…" › `Settings` opens Settings (Back: `Books`); in a book, the bar's "…"
  › `Settings` opens it with Back `Book`; Finish › `Connect hosting` closes the sheet and opens Settings › Hosting.

## Done when

- M1–M2 pinned in `e2e/polka-settings-rows.spec.ts` and green; `pnpm typecheck`, `pnpm deps`, `pnpm knip`,
  `pnpm check:polka-tree`, unit tests green, stryker ≥ 85 on changed lines; the PR body lists each Must with its
  test.
