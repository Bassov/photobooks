# rd-book-carry

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-carry
Status: done

## Scope

Redesign program stage `rd-book`, item B5 (Owner 2026-12-05): photos in the pointer's hand in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-book` 4.3 (`03c`) and the Designer spec `rd-book` (§3 rows Carried and the frame target; §4.3; §6 B5; §7 B5). Owner decisions D8 (no interface size), D9 and D10 (D10.11: ordinary behaviour is decided here). Places on pages, the line between spreads, the cover target and the six-photo rule are B6; a spread carried is B7. `pages/rd-book.ts` is not edited (DP03 and DP06 turn built through its glob).

- [x] `book/Carried/` (`.tsx`, `.css`): the photo itself, width clamp(110, source, 168) at its own proportions, −2°, radius 2, `--shadow-lifted`, centred on the pointer, springing from the source's size in 300 ms; several fanned (8 / 7 px 5°, 16 / 14 px 10°, three drawn) with the count 22 tall, 10 px out at the top right
- [x] `book/demo/useCarry.ts`: sources a tile, the tiles picked (the pressed one first) and a frame's photo; 4 px before a press is a carry; the frame under the pointer lit (3 px `--yellow` 2 px away, its photo 1.04 in 240 ms on the spring); the source at 20 % (tile) / 32 % (frame); nothing selected meanwhile; the three status sentences; Esc, a drop on nothing or a lost pointer go back in 240 ms
- [x] Drops: a tray photo takes the frame and the one there goes back to the tray (a placed one swaps, as Replace does); several: the first takes the frame, the rest the spread's empty frames, the toast counts what was added; a frame's photo swaps with another frame's, or onto the tray leaves its frame empty; each one step of Undo. The Tray's picking hook (`onCarry`, `sources`)
- [x] Scenarios DP03 `Photo carried to a frame` and DP06 `Photo taken from a frame` as a file under `book/scenarios/drag-place-replace/`
- [x] `e2e/kit-next-book-carry.spec.ts`
- **Browser check:** `/uikit/next/#/full/drag-place-replace?scenario=Photo%20carried%20to%20a%20frame` at 1440 × 900: tile 08 at 20 % in the tray, the carried photo 110 wide turned −2° over the tall photo of page 8, which is lit yellow; a click there puts 08 in the frame. `?scenario=Photo%20taken%20from%20a%20frame`: the hero's frame at 32 %, the tall frame lit, a click swaps them. `?scenario=Photos%20placed`: drag a tile onto a photo; pick three tiles and drag them; Esc puts them back
- **Done when:** `e2e/kit-next-book-carry.spec.ts` green: the `Carried` box, turn and shadow; the fan and count for 3; source 20 % / 32 %; frame target outline and 1.04; replace and swap results; Esc returns in 240 ms; the three status sentences; the photo bar away meanwhile (checked by paint once); existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
