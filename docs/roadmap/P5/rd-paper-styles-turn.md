# rd-paper-styles-turn

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-paper-styles-turn
Status: done

## Scope

Redesign stage `rd-demo`, item P2 of Designer spec `rd-demo-1` (§2 `MADE_SAMPLE`, `printed()`, Arrange's operations on `made`; §3 `Slot`, `StyledFrame`, `SpreadPaper` `as`, the Paper CSS block; §4.1, §4.2; §5 page `designed-spread` DS01, DS02, DS04, DS09; §6 P2; §7 P2; hand-off `rd-demo-1.md` 4.1, 4.2, 6, 7; accepted `02m`, `03g`, `62` rows 1 and 3; phase K, new kit tree `uikit/next/` only). Depends: `rd-paper-gap` (P1). Arrange states, `PhotoInFrame` angle, `placePhotoBar` and DS03, DS05–DS08, DS10 are P3; the site, PV06, RD16 are P4.

- [ ] `book/SpreadPaper` `Slot` gains `look?`, `styleKey?`, `angle?`, `box?`: with a look `data-look`, `data-line` when line > 0, `pk-styled` beside `pk-slot`, the photo inside one `div.pk-slot-in.pk-styled-photo`; `angle` = `rotate` about the middle; no look and no angle = today's DOM. Line floor `max(var(--pk-px, 1px), line mm)`, drawn at 40 % on a paper under 560 px (container query); Body text and the tiny steps (W < 560, W < 160)
- [ ] `design/StyledFrame` becomes `Slot` with `look` (keeps `data-styled`, `data-style`); `StyledFrame.css` goes, its rules live in `SpreadPaper.css`; Design sets `--pk-px` so Hairline is 1 px on the screen
- [ ] `book/demo/paper.ts`: `StyleLook`, `MAT_COLOR`, `LINE_COLOR` moved from `design/demo/limits.ts` (re-exported there), `MADE_SAMPLE`, `printed()` (drops empty frames, text with no lines, missing-file frames); `SpreadPaper` prop `as?: "editor" | "print"`; `bookOps.ts` Shuffle and a layout keep text layers and items and make frame layers anew, level and unstyled, under the text; layout thumbnails show no turn, style or text
- [ ] New feature page `designed-spread` ("A spread made in Design") in `pages/rd-book.ts`, scenarios in `book/scenarios/designed-spread/`: DS01 `Whole book`, DS02 `Spread`, DS04 `The four styles`, DS09 `Design's own things`
- [ ] `e2e/kit-next-paper-styles-turn.spec.ts`: §4.2's table for DS01, DS02, DS04 and Design's `The built-in styles on the page` (Hairline 1 px on the screen), 40 % at paper W 559 and full at 560, Body's line breaks equal at W 1384, 266 and 91, a paint check for the visible line and turn; `paper.test.ts` units for `paperOf`, `printed`, Shuffle on DS02; pins moved in `kit-next-design-styles` and where they move in `kit-next-book-paper`, `kit-next-book-flatplan`, `kit-next-design-text`, `kit-next-design-surface`; page counts in `kit-next-index`, `kit-next-pages`
- **Browser check:** kit `#/full/designed-spread?scenario=Whole book`: cell 7–8 shows Hairline, Soft corners, the own style turned 4°, the Title and Body, the empty frame; `?scenario=Spread`: the same at W 1384, a click on Body lets the selection go; Design's `The built-in styles on the page`: Hairline 1 px on the screen
- **Done when:** the new e2e and `paper.test.ts` pass; other `kit-next-book-*`, `kit-next-design-*`, `kit-next-paper-gap` specs green; `uikit:qa:quick` green
- **Hard nos:** no edits to `uikit/src/**`, `src/**`, `uikit/scripts/qa.mjs`, `openspec/specs/`, `book/PhotoInFrame/**`, `book/SpreadOnTable/**`, `book/demo/placePhotoBar.ts`, `shelf/**`, `demo/**`, `masters/**`, `book/FlatplanCell/**`, `book/Flatplan/**`, `cover/**`, `design/MasterItem/**`, `design/TextFrame/**`, `ui/**`, `kit/**`, `components-page/**`, `styles/**`, `icons.ts`, `frame/**`, other `pages/rd-*.ts`; no interface size (`?ui=`, `--ui-scale`, zoom)
- **UI kit:** `uikit/next` `#/feature/designed-spread`, `#/feature/spread-list-panel`, `#/feature/pasteboard-workspace`
