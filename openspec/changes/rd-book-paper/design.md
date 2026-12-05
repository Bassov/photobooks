## Decisions

1. Tree per Designer spec §2 under `uikit/next/src/book/`; `frame/**` read-only, composed through its props in `BookDemo`.
2. `SpreadOnTable` ports the Studio's `canvas` + `place` (kit.js), even-pixel shift included; numbers in spec §3/§6.
3. `SpreadPaper` ports `core/engine.css` `.pb-spread/.pb-slot/.pb-gutter` and kit.css's table empty frame, numbers unchanged.
4. `layoutsFor(n)`: the ten layouts with `n` frames (`4` = 4 or more), all for `null`.
5. Scenarios are data files under one eager glob (IIFE bundle); a built feature lists its files' names, an unbuilt one spec §5's.
6. Photos: the kit's 160 px tiles until R5 brings full size.

## Touch-set & Test Plan

| File                                                             | Why           |
| ---------------------------------------------------------------- | ------------- |
| `uikit/next/src/book/demo/book.ts`                               | sample book   |
| `uikit/next/src/book/demo/layouts.ts`                            | layouts       |
| `uikit/next/src/book/demo/BookDemo.tsx`                          | demo frame    |
| `uikit/next/src/book/SpreadPaper/SpreadPaper.tsx`                | paper         |
| `uikit/next/src/book/SpreadPaper/SpreadPaper.css`                | paper rules   |
| `uikit/next/src/book/SpreadOnTable/SpreadOnTable.tsx`            | placing       |
| `uikit/next/src/book/SpreadOnTable/SpreadOnTable.css`            | placing rules |
| `uikit/next/src/book/scenarios.ts`                               | glob          |
| `uikit/next/src/book/scenarios/pasteboard-workspace/01-paper.ts` | PW01          |
| `uikit/next/src/pages/rd-book.ts`                                | manifest      |
| `e2e/kit-next-book-paper.spec.ts`                                | B1 checks     |
| `e2e/kit-next-index.spec.ts`                                     | count pin     |
| `e2e/kit-next-pages.spec.ts`                                     | pager pin     |

Reuses rd-frame's `EditorFrame`, `TopBar`, `SpreadBar`, `TableStandIn` and tokens. e2e: happy (paper box, shadow, gutter, frames, slots, paint), empty (an unbuilt feature's page), interact (Back, mode switch), document scroll 0 on both axes; the ten layouts against the Studio's numbers.
