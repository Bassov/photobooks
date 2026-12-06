## Decisions

1. Fitting layouts are sample data (the Studio engine's answer, `33` row 3 names): pages 7–8 → `Hero + grid`, `Three and one`, `Four on a line`; `Full page + one` → itself only; other spreads → the ten of the same frame count. New layouts live in `book/demo/useLayouts.ts`.
2. The spread shows `preview ?? kept`; on a layout other than its own the photos fill the frames in order. Keep or Shuffle lets the selection go.
3. Shuffle off keeps focus with `aria-disabled` (Studio `.is-off`).
4. The 240 ms move: a `display: contents` wrapper turns on a `.pk-slot` box transition only after Shuffle; hover and click switch at once.
5. LS01 starts with `Three and one` under the pointer as drawn; the first real pointer move hands over to live hover. LS02 passes its own book (`BookStart.book`).

## Touch-set & Test Plan

| Path                                                              | Why                   |
| ----------------------------------------------------------------- | --------------------- |
| `uikit/next/src/book/LayoutThumb/LayoutThumb.tsx`                 | live thumb + tooltip  |
| `uikit/next/src/book/LayoutThumb/LayoutThumb.css`                 | the move              |
| `uikit/next/src/book/demo/useLayouts.ts`                          | data, hook, keys      |
| `uikit/next/src/book/demo/BookDemo.tsx`                           | wiring                |
| `uikit/next/src/frame/SpreadBar/SpreadBar.tsx`                    | live layouts, Shuffle |
| `uikit/next/src/frame/SpreadBar/SpreadBar.css`                    | Shuffle off           |
| `uikit/next/src/book/scenarios/layouts-shuffle/01-layouts-bar.ts` | LS01, LS02            |
| `e2e/kit-next-book-layouts-bar.spec.ts`                           | §6 B10                |

- Reuse: ui `LayoutPicker`, `LayoutThumb`, `Tooltip`, `Button`; kit tokens (`styles/tokens.css`, per `docs/design.md`) `--edge-hover`, `--ink-3`, `--ease-spring`.
- Tests: e2e only (kit), per §6 B10; paint of the previewed frames once.
