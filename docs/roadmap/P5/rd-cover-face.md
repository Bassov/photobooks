# rd-cover-face

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-face
Status: done

## Scope

Redesign program stage `rd-cover`, item C1 (Owner 2026-12-05): the cover's face in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-cover` (4.2, 4.6; engine `.pb-cover*`, kit.css `.k-backtext`) and the Designer spec `rd-cover` (§2 tree, §3 `CoverFace` and the cells row, §5 pages, §6 C1, §7 C1), with the addenda `rd-cover-1`, `-2`, `-3` (later items' slots). Owner decisions D8 (no interface size), D9, D10. Uses B2's `Flatplan` / `FlatplanCell` and C21's `tone.ts` read-only.

- [ ] `cover/demo/cover.ts`: the four designs (A _Photo all over_, B _Cloth with a photo_, C _Type only_, D _Photo with a title band_), the bar's six colours, the sample book's cover (design A, `#4a776c`, its stamped ink, the title, the back's text, photo 07), the engine's title sizes per design
- [ ] `cover/CoverFace/` (`.tsx`, `.css`): front and back of each design, ported rule by rule from the engine (`.pb-cover*`, `.pb-face-*`), the back's text (`.k-backtext`) at 3.16 % of the face's width
- [ ] `pages/rd-cover.ts` rewritten once: screen `cover` "Cover and Book settings", features `cover-editor`, `endpapers`, `book-settings` with every scenario name of spec 5; a feature is built when it has a scenario file (`cover/scenarios.ts`, glob over `cover/scenarios/<slug>/<nn>-<item>.ts`)
- [ ] CV19 `Whole book: back cover`: rd-book's whole book with the Cover and Back cover cells drawn by `CoverFace` (B2's stand-in replaced); the cover, the endpapers and the back cover lift under the pointer as a spread does, with no `Shuffle` and no "…"
- [ ] `e2e/kit-next-cover-face.spec.ts`; the Cover-cell pins of `e2e/kit-next-book-flatplan.spec.ts` that move (the hover lift); the index's and pager's feature counts (31 → 33, Cover 1 → 3)
- **Browser check:** `/uikit/next/#/full/cover-editor?scenario=Whole%20book%3A%20back%20cover` at 1440 × 900: the Cover cell shows the photo with `OAHU, FEBRUARY 2026` low left in ink, the Back cover cell the green cloth with `For Mum, who taught us to swim.` at 4.2 px; the cover lifts 4 px under the pointer with no buttons
- **Done when:** `e2e/kit-next-cover-face.spec.ts` green (the four designs' titles at 320 × 240: size and colour; the two cells draw `CoverFace`, checked by paint once; the back's text 4.2 px; hover lift without `Shuffle` and "…"; the manifest lists three features); every other `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
