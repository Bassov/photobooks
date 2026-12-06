# rd-start-rename

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-start-rename
Status: done

## Scope

rd-start S5 (Spec `shared/design/rd-start/spec.md` §3 `BookTile`, `TitleField`; §4.2 Rename, Duplicate; §5 B03, B05; §6 S5). Kit only, `uikit/next/src/start/`.

- [ ] `Rename` in a tile's menu puts `TitleField` over the title (193.81 × 26, 9 px left of the title, ≤ 0.5 px) with the whole title selected; nothing else in the tile moves. Enter and blur keep the trimmed text; Esc and an empty field keep the old title; a long text scrolls; Enter and Esc put the focus on the tile's "…".
- [ ] `Duplicate` adds `<title> (copy)` (then `(copy 2)`, `(copy 3)`), `edited just now`, first under `Last edited`; the others move over `--t-move`; no toast; the focus stays on the opener.
- [ ] Scenarios B03 `Rename`, B05 `Duplicate` as files in `start/scenarios/recents-home/` (no manifest edit).
- [ ] `e2e/kit-next-start-rename.spec.ts` green (the editing state checked by paint once); existing `e2e/kit-next-*.spec.ts` stay green; old kit `uikit/src/**` untouched.
- **Browser check:** `#/full/recents-home?scenario=Rename` and `?scenario=Duplicate` at 1440 × 900; Rename and Duplicate from the "…" of `Tyrol, March` in `?scenario=Books`.
