# polka-cover-door

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-cover-door
Status: done

## Scope

`[prep]` KC0 of `rd-prod-w5` (spec §1 row 1, §2 R1, §3 door paragraph and KC0 row; lane `kit-cover`). No pixel
changes, no `uikit/**` edit, no kit e2e edited. Off limits: `uikit/**`, `src/polka/kitFrame.ts`,
`src/polka/kitBook.ts`, `src/polka/kitStart.ts`, `src/polka/kitFinish.ts`, `src/polka/kitSample.ts`,
`src/polka/start/**`, `src/editor/**`, `src/core/**`.

- [x] A door `src/polka/kitCover.ts`: one `export * from` line per part of `uikit/src/cover/` that is closed
      already (`BarSwitch`, `TableNote`, `BookSettings/WarnBlock`, `BookSettings/parts`, `CoverSet/layout`,
      `CoverPhoto/slot`), nothing else. `EndpaperBar` is held back: its closure reaches `cover/demo/tone.ts`
      (through `EndpaperSheet`, a type import) and `book/SpreadPaper/SpreadPaper.css`; a later KC item that
      closes `EndpaperSheet` adds its line.
- [x] `scripts/check-polka-tree.mjs`: T1 takes the file as a door (`COVER_MODULES`, in order); T6 "closed door"
      guards it as the fourth closed door: the closure of every line (type imports too) holds no `demo/` or
      `scenarios/` file and stays in `uikit/src/` `ui/`, `core/`, `cover/`, `book/types`, `book/PhotoInFrame/`,
      `book/PhotoExtent/`, `book/SpreadPaper/Slot`, `book/CaptionField/`, `frame/PhotoBar/`.
- [x] `.dependency-cruiser.cjs`: `kit-through-the-door` lets the door through; `door-takes-components`:
      `kitCover.ts` → `^uikit/src/cover/` only. `knip.json`: the door as an entry. `src/polka/README.md`: one line.
- **Browser check:** none (no UI; nothing imports the door yet).

## Done when

- `check-polka-tree.test.mjs`: T6 fails on an injected `cover/demo/` type import behind a `kitCover.ts` line;
  `kitCover.test.ts`: each door line resolves and the door re-exports exactly those modules.
- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; no kit e2e
  edited; no pixel change.

## Done

- 2026-12-14: the door with 6 lines (the closed parts of Spec §1 row 1 but `EndpaperBar`, held back: through
  `EndpaperSheet` it reaches `cover/demo/tone.ts` and `book/SpreadPaper/SpreadPaper.css`); T6 allow list for the
  Cover door; the planted `cover/demo/` type-import test; depcruise rule, knip entry, README line.
