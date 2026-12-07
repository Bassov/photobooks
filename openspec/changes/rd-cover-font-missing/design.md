## Decisions

1. `AddedFont.state?: "gone" | "unread"` (`demo/fonts.ts`). `titleFace` gives `FONTS[0]` upright (the design's weight) for a picked font with a state; `useBookFaces` fetches nothing for it.
2. `FontButton` and `FontList` read the state from `BookFontsContext` (already around `CoverBar`); `CoverBar` untouched. Wrong button: inset 1.5 px `--ink` over hover/open, `Icon` `tri` 14 px, caret `margin-left: -4px` (Studio `.k-fonterr + svg`).
3. Unloaded row: the list's `--font-ui` 500; `tri` 13 px, `margin-left: auto`, tick after it `margin-left: 0` (triangle 182, tick 205). Tooltip: the kit's `TooltipTrigger` controlled, opened 300 ms after the pointer enters, `Tooltip` `triggerRef` on the triangle (a focusable trigger would be a tab stop inside the option).
4. Foot: refused (`alert`, C18) > standing (`note`; the title's row `aria-describedby`) > a scenario's foot.
5. Mending: the reader meets a row of that name with a state → a new face, an `AddedFont` without state; `withAdded` replaces it in place (`CoverDemo.onAddFont`, one line).

Tokens: `--ink`, `--font-ui`, `--fill`, `--edge-hover` (docs/design.md); sizes are the Studio hand-off's. Skill `ui-review` before push.

## Touch-set & Test Plan

| Path                                                                   | Why        |
| ---------------------------------------------------------------------- | ---------- |
| `uikit/next/src/cover/demo/fonts.ts`                                   | 1, 5       |
| `uikit/next/src/cover/FontButton/FontButton.tsx`                       | 2          |
| `uikit/next/src/cover/FontButton/FontButton.css`                       | 2          |
| `uikit/next/src/cover/FontList/FontList.tsx`                           | 3, 4       |
| `uikit/next/src/cover/FontList/FontList.css`                           | 3          |
| `uikit/next/src/cover/demo/CoverDemo.tsx`                              | 5          |
| `uikit/next/src/cover/scenarios/cover-editor/31-cover-font-missing.ts` | CV31–CV33  |
| `e2e/kit-next-cover-font-missing.spec.ts`                              | C19 checks |
| `docs/roadmap/P5/rd-cover-font-missing.md`                             | item       |

Tests: e2e only (CV31–CV33 numbers, words, roles, tooltip, mending, another font, refused over standing, a paint probe of the triangle).
