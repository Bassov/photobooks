# polka-finish-runs

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-finish-runs
Status: done

## Scope

`[prep]` P42a of `rd-prod-w6` (spec §2 R2, §4 P42a, §9), core only with its openspec proposal. No UI: P39a draws
the sheet, P42b the hidden toasts. No `src/polka/**`, `uikit/**`, `src/core/print/**`, `src/core/templates/**`,
`src/editor/projectSession.ts`, `src/editor/bookStore.ts`, `.dependency-cruiser.cjs` or
`scripts/check-polka-tree.mjs` file is touched; the print and site-export stores are read only; the old pills and
dialogs work as today.

- [x] `src/editor/finish/finishRuns.ts`: one store over `printStore`, `exportSiteStore`, `publishStore`. Per run
      (`pdf`, `publish`, `site`) `rest` / `run` (pct and the store's counters) / `done` (the outcome) / `fail`,
      moved on the stores' changes: an end is kept after the old store expires it, a failure standing in an old
      store from before is `rest`.
- [x] A result is shown once: `sheetOpened()`, `sheetClosed()`; an end seen in the open sheet goes to `rest` on
      `sheetClosed()`; an end that came hidden is `unseen` until `sheetOpened()`. `hiddenEnd` events, one per end
      that came with the sheet closed, never twice, never for an end with the sheet open.
- [x] `waits.publish` while the website is saved, `waits.site` while the book is published; a PDF runs beside
      either.
- [x] `publishStore.ts`, `startPublish.ts`: the running state also carries `phase`, `done`, `total` from the
      worker (added fields; the old pill reads `percent`; existing tests unedited except the publish fields). A
      publish still asks before the tab closes.
- [x] `src/editor/finish/pdfOptions.ts`: `{ layout: "single" | "2up" | "4up", bleed, open }` per book id in
      `localStorage` key `photobooks.finish.pdf.v1`; default single / bleed on / closed; broken or blocked storage
      reads as the default; a book removed from the library drops its entry at the next write. Not an undo step,
      does not make the book unsaved.
- [x] `src/editor/finish/finishTestApi.ts`: e2e hooks behind the session test API's guard: force each store's
      state and the hosting summary.
- **Browser check:** none (no UI).

## Done when

- Unit (spec Musts): U1 done while hidden stays `done` after 4 s and after 60 s; U2 open, close → `rest`; U3 done
  with the sheet open, close → `rest`, no `hiddenEnd`; U4 a hidden failure is `unseen` until opened; U5 two runs
  kept apart; U6 `waits` both ways; U7 the old stores and their tests unedited except new publish-field cases; U8
  options: default, write, read, another book, broken JSON.
- `pnpm typecheck`, `pnpm deps`, `pnpm knip` green; stryker-diff at the gate on the changed files.

## Done note

- `knip.json` gained one production entry line (`src/editor/finish/{finishTestApi,pdfOptions}.ts!`, its own
  commit, placed apart from K0 #1137's hunk): `knip --production` reports the new files as reachable only from
  tests, and knip has no in-file marker for unused files. P39a drops the line when `FinishHost` mounts the core.
- The publish progress event carries the step nested (`step: { phase, done, total }`); the running state carries
  `phase`, `done`, `total` flat, absent until a progress names them.
