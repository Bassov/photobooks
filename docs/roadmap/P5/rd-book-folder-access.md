# rd-book-folder-access

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-folder-access
Status: done

## Scope

Redesign program stage `rd-book`, item B16 (Owner 2026-12-05): the tray and Finish while Chrome withholds the book's photo folder, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-book` 4.10 (`02j`) and the Designer spec `rd-book` (§3 row `TrayNotice`; §4.10; §5 `tray-photos` 05–07; §6 B16; §7 B16). Owner decisions D8 (no interface size), D9 and D10 (D10.11: ordinary behaviour is decided here). `pages/rd-book.ts` is not edited (TP05–TP07 turn built through its glob). `ui/PhotoTile` is not edited: in `02j` the strip leaves, so no tile is drawn.

- [x] `book/TrayNotice/` (`.tsx`, `.css`): the 13 px line in the strip's place: the 14 px triangle, the first sentence 600 ink, the second `--ink-2`, 8 apart; too long: the second sentence leaves first, then the first ends in an ellipsis; the line's tooltip (`title`) is both sentences. Its button: main, 34 tall, the 13 px folder mark and `Allow access to 2026-02 Oahu` (247 wide), up to 320 px, then the folder's name is cut. Not found: `Polka cannot find the folder 2026-02 Oahu.` / `If it is on a drive that is not plugged in, connect the drive.` and `Try again` (no mark)
- [x] The Tray's `withheld` slot (`notice`, `action`): the notice stands in the strip's place, the action in `Fill empty frames`'s, 16 px before the folder button; Unplaced and the sort are off; the counts stay
- [x] `FinishButton`: `off` with a `tip` stays in the Tab order (`aria-disabled`), reads `--yellow-off`, shows its tooltip under it and does nothing when pressed; `off` without a tip unchanged (the making)
- [x] `book/demo/FolderAccessDemo.tsx`: the whole book in Arrange, the tray withheld, Finish off with `Finish needs the photos. Allow access to 2026-02 Oahu first` (not found: `Finish needs the photos. Polka cannot find 2026-02 Oahu`); `Allow` / `Try again` answer after 600 ms and the strip returns through `Checking photos` (2 s), Finish back to rest
- [x] Scenarios TP05 `Chrome asks again`, TP06 `Folder not found`, TP07 `After Allow` under `book/scenarios/tray-photos/`
- [x] `e2e/kit-next-book-folder-access.spec.ts`
- **Browser check:** `/uikit/next/#/full/tray-photos?scenario=Chrome%20asks%20again` at 1440 × 900: the tray shows the triangle and both sentences where the strip was, the yellow `Allow access to 2026-02 Oahu` 16 px before the folder button, Unplaced and the sort off, `Finish` pale yellow with its tooltip under it; press `Allow`: after 600 ms `Checking photos`, then the strip and Finish yellow. At 1024 × 768 the second sentence is gone
- **Done when:** `e2e/kit-next-book-folder-access.spec.ts` green: the line and its three parts (≤ 0.5 px, colours exact); button 34 tall yellow, 247 wide, 16 px before the folder button; switch and sort off; Finish `--yellow-off` with the tooltip; `Try again` variant; Allow → Checking → strip; the cut order at 1024; one paint check that the notice shows and no tile is painted; existing `e2e/kit-next-book-*.spec.ts` (not #838/#839's) and `kit-next-frame-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
