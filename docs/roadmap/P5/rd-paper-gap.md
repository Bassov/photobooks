# rd-paper-gap

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-paper-gap
Status: done

## Scope

Redesign stage `rd-demo`, item P1 of Designer spec `rd-demo-1` (§0, §1, §2 model, §3 components, §4.4 text and master items, §6 P1, §7 P1; hand-off `rd-demo-1.md` 3, the SpreadPaper gap; accepted `02`, `03`; phase K, new kit tree `uikit/next/` only). The paper outside Design gains what accepted `02` and `03` already draw: the Title, the master's running heads and page numbers, Arrange's quiet `+`. Styles, turns, Body, `printed` are P2; Arrange states P3; the site P4.

- [ ] `book/demo/paper.ts` + `paper.test.ts`: `Made`, `PaperLayer`, `PaperItem`, `Paper`, `paperOf(book, index, master)`, `masterItems` (moved from `design/demo/spreads.ts` without `tag`; Design adds its tags), pages 7–8's accepted `made` (five frames in layout order, the Title at 301, 18 mm, 118 × 39.75 mm; left head at 100 mm, right head, number `7`, no `8`); `book/demo/book.ts` `Spread.made?`; `bookOps.ts` Shuffle keeps text and items over new level frames
- [ ] `book/SpreadPaper/PaperText.tsx` (Title) and `PaperItem.tsx`: the display parts of `design/TextFrame` and `design/MasterItem`, their type rules moved to `SpreadPaper.css` (classes kept); `TextFrame` / `MasterItem` render them and add caret, empty edge, dashes, tag
- [ ] `SpreadPaper` draws `paperOf`: items under the frames, the Title over them, captions, the fold; a cell under 560 px sets the Title at 4.4cqw scaled 0.5 (under 160 px 8.8cqw at 0.25); master A only
- [ ] `book/SpreadOnTable/QuietOver.tsx`: Arrange's quiet `+` (13 × 13, `--surface`, 1 px ink 60 %, 2 px inside the frame's lower right corner) when the Title leaves a line out; the text frame is not a target in Arrange (a click on it lets the selection go, Tab never stops on it)
- [ ] `e2e/kit-next-paper-gap.spec.ts`: Spec §6 P1 at 1440 × 900, ±0.5 px, the visible type checked by paint; pins in `kit-next-book-paper`, `kit-next-book-flatplan`, `kit-next-design-text`, `kit-next-design-surface` updated only where the paper gains children
- **Browser check:** kit `#/full/spread-list-panel?scenario=Book`: cell 7–8 shows the Title, two heads and `7`; cell 3–4 two heads, `3`, `4`; cell 1–2 nothing. `#/full/pasteboard-workspace?scenario=Spread`: the Title, heads, `7` and the quiet `+` at the Title's lower right corner; a click on the Title after selecting a photo lets the selection go
- **Done when:** the new e2e and `paper.test.ts` pass; other `kit-next-book-*`, `kit-next-design-*`, `kit-next-masters-*` specs green; `uikit:qa:quick` green
- **Hard nos:** no edits to `uikit/src/**`, `src/**`, `uikit/scripts/qa.mjs`, `ui/**`, `kit/**`, `components-page/**`, `styles/**`, `icons.ts`, `pages/**`, `demo/**`, `shelf/**`, `masters/**`, `frame/**`, `design/demo/**` (except the `masterItems` move in `spreads.ts`), `design/DesignSurface/**`, `book/FlatplanCell/**`, `book/Flatplan/useBookKeys.ts`, `cover/**`, `e2e/kit-next-index.spec.ts`, `e2e/kit-next-pages.spec.ts`; no interface size (`?ui=`, `--ui-scale`); not P2 (styles, turn, 40 %, Body, `printed`)
- **UI kit:** `uikit/next` `#/feature/spread-list-panel`, `#/feature/pasteboard-workspace`
