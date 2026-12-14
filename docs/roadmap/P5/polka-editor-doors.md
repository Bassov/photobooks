# polka-editor-doors

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-editor-doors
Status: done

## Scope

`[prep]` K0 of `rd-prod-w2` (spec §1 row 3, §2 R1, §3 "Doors", "T6", K0 row; lane `kit-frame`). No pixel
changes, no `uikit/**` edit, no kit e2e edited. Off limits: `src/polka/start/**`, `src/polka/screens/**`,
`src/polka/kitStart.ts`, `src/polka/kitSample.ts`, `src/editor/**`, `src/core/templates/**`.

- [x] Two doors `src/polka/kitFrame.ts` and `src/polka/kitBook.ts`: one `export * from` line per kit part of
      `uikit/src/frame/` and `uikit/src/book/` that is closed already (§1 row 3; `PhotoBar/PhotoBar` and
      `TopBar/HistoryButton` by file), nothing else.
- [x] `scripts/check-polka-tree.mjs`: T1 takes both files as doors; T6 "closed door": the import closure of every
      door line (type imports too) holds no file under `demo/`, `scenarios/`,
      `uikit/src/(sample|kit|pages|cover|design|masters|finish|settings|shelf|demo)/`; allowed `ui/`, `core/`,
      `frame/`, `book/`, `start/(FirstRun|SampleLine|Steps)/`.
- [x] `.dependency-cruiser.cjs` `door-takes-components`: `kitFrame.ts` → `^uikit/src/frame/`, `kitBook.ts` →
      `^uikit/src/book/`. `knip.json`: both doors as entries. `src/polka/README.md`: one line.
- Narrowed (agent, for the orchestrator to confirm): the doors open the 12 listed parts that also pass the
  product's gates: `frame/` BookTitle, LeftOutLink, LeftOutPopover, MoreMenu, Table; `book/` DropWord,
  InsertLine, MissRow, MissingReview, RemovePhotosDialog, SpreadMenu, TemplateCell. Held back (closed, but
  `uikit/**` is off limits here): BackButton, FinishButton, PhotoBar/PhotoBar, Preview, SizeButton,
  TopBar/HistoryButton, TrayLine, ZoomItem, TileCross, TrayNotice fail `pnpm typecheck` (13 × TS2375,
  `exactOptionalPropertyTypes`: an optional prop passed as `x | undefined`); ShortcutsSheet imports `react-aria`,
  which the root `package.json` does not list (`pnpm knip`). Each comes in by one door line once a kit item fixes
  it.
- **Browser check:** none (no UI; nothing imports the doors yet).

## Done when

- `check-polka-tree.test.mjs`: T6 fails on an injected `demo/` import behind a door line; `kitFrame.test.ts`,
  `kitBook.test.ts`: each door line resolves.
- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; no kit e2e
  edited.

## Done

- 2026-12-14: doors with 5 + 7 lines (11 closed parts held back, see Scope "Narrowed"); T6 with
  `importClosure` / `checkClosedDoor` and its planted type-import test; depcruise, knip, README.
