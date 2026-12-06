## Decisions

1. No `BookDemo` edit (lane rule): `book/FlatplanCell/coverOpen.ts` exports `CoverOpenContext`. A `cover` / `back` cell without `onOpen` reads it; when set, the paper takes the click, Enter, `tabIndex=0` and `role="link"` named by its label (CV19 pins no buttons there). Focus ring: 2 px `--ink`, offset 2 (the kit's ring).
2. `cover/demo/CoverDemo.tsx` switches `book | cover`: the cover view is `EditorFrame` (view `cover`: one line in `EditorFrame.tsx`), `TopBar` with `Whole book`, `CoverSet`, the cover's tray. Back mounts the whole book again.
3. Rule 4.1 is a pure function of the measured table (`CoverSet/layout.ts`); widths to 0.1 px and the set's width rounded before centring, as the Studio's `coverSet` (this gives the spec's x 29 at 1024 × 768).
4. `TableNote` takes `at` as any CSS length, so C9 reuses it at 25 % / 75 %.

## Touch-set & Test Plan

| File                                                             | Why                    |
| ---------------------------------------------------------------- | ---------------------- |
| `uikit/next/src/cover/demo/shops.ts`                             | shops                  |
| `uikit/next/src/cover/demo/spine.ts`                             | spine                  |
| `uikit/next/src/cover/CoverSet/layout.ts`                        | 4.1                    |
| `uikit/next/src/cover/CoverSet/CoverSet.tsx`                     | set                    |
| `uikit/next/src/cover/CoverSet/CoverSet.css`                     | set                    |
| `uikit/next/src/cover/TableNote/TableNote.tsx`                   | note                   |
| `uikit/next/src/cover/TableNote/TableNote.css`                   | note                   |
| `uikit/next/src/cover/demo/CoverDemo.tsx`                        | view                   |
| `uikit/next/src/cover/scenarios.ts`                              | start                  |
| `uikit/next/src/cover/scenarios/cover-editor/01-cover-screen.ts` | CV01, CV04, CV20, CV21 |
| `uikit/next/src/book/FlatplanCell/coverOpen.ts`                  | hook                   |
| `uikit/next/src/book/FlatplanCell/FlatplanCell.tsx`              | hook                   |
| `uikit/next/src/book/FlatplanCell/FlatplanCell.css`              | ring                   |
| `uikit/next/src/frame/EditorFrame/EditorFrame.tsx`               | view                   |
| `e2e/kit-next-cover-screen.spec.ts`                              | checks                 |

Tokens: `--shadow-lifted`, `--r-paper`, `--ink`, `--ink-2`, `--font-ui`. e2e per the roadmap's Done when; no unit tests (kit is outside vitest coverage).
