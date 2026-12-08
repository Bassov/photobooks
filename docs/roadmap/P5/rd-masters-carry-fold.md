# rd-masters-carry-fold

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-carry-fold
Status: done

## Scope

Redesign program stage `rd-masters`, item M5 (Owner 2026-12-05; after M2, B5 `useCarry` / `Carried`, B6 `DropWord`): a master carried onto a spread and the folded masters row, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-masters` 4.1 (`09c`, `09d`) and the Designer spec `rd-masters` (§3 `MastersRow`, `CarriedMaster`, the taking spread, §4.1 Carried and Folded, §5 MR08, MR09, §6 M5, §7 M5). Owner decisions D8 (no interface size), D9 and D10 (D10.11: ordinary behaviour is decided here). `useCarry`, `Carried` and `DropWord` are not edited: `DropWord` and `Carried`'s look are used as they are; `useCarry` carries photos only, so the master's carry follows its pattern in `masters/`.

- [x] A drag from a master's paper (after 3 px) carries it: the master keeps its place, its paper at 32 % with no shadow; in hand `CarriedMaster`, the master's small picture 132 wide, turned −2°, `--shadow-lifted`, the ink chip with its letter on the top right corner; the status line reads `Master B in hand. Drop it on a spread to use it there` (326 × 28)
- [x] In Design the spread under the pointer that can take it has the 3 px `--yellow` outline 3 px off its paper and `Use master B` centred on the paper; a drop there makes its tag read B; Esc, a drop on the cover, an endpaper, the back, the row itself or a spread that already has B change nothing
- [x] The masters row folds on a click on its head: 35 tall (head 30, 4, hairline), 14 under it, the grid at y 117, the mark turned to the right chevron, the hint `2 masters` (`1 master`); the word underlined (offset 3) under the pointer; the fold is kept per book after leaving and returning to the whole book
- [x] Scenarios MR08 `Master carried`, MR09 `Row folded`
- [x] `e2e/kit-next-masters-carry-fold.spec.ts`
- **Browser check:** `/uikit/next/#/full/masters-row?scenario=Master%20carried` at 1440 × 900: master B faint in the row, its small picture in hand with the chip `B`, pages under the pointer outlined in yellow with `Use master B`, the status line; drop → the tag reads B. `Row folded`: the row 35 tall, `2 masters`, the grid at 117; open a master and come back: still folded
- **Done when:** `e2e/kit-next-masters-carry-fold.spec.ts` green at 1440 × 900 (±0.5 px, colours exact): MR08 source paper 32 %, no shadow; carried 132 wide with its chip; outline 3 px offset 3 (its yellow pixels painted under the pointer); line 326 × 28; drop → B, Esc / cover / same master change nothing; MR09 row 35, grid at 117, `2 masters`, the mark turned, underline on hover, the fold kept; every `kit-next-masters-*` and `kit-next-book-*` spec green (Arrange unchanged, label row order kept); `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
