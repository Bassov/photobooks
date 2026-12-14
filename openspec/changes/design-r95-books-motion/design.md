## Decisions

1. `uikit/src/start/BookGrid/motion.ts`: `useBookGridMotion(root, keys)` → `{ duplicating, removing(index), cancel }`, the demo's `places` / `fadeOut` / close-up with the same tokens. A pending move runs once the key order changes (prod relists async; the kit changes on the next render, so it draws as today). `BookGrid.tsx` re-exports it, so `kitStart.ts` keeps one line per folder.
2. The ghost sets `position: absolute; margin: 0; pointer-events: none` inline: the kit's rule is scoped to `.pk-books`, prod's root is `.po-books`.
3. Prod Remove hides the book at once and fades its copy; a failed delete brings it back. The only book is not hidden: A02 replaces the screen.
4. M284: `BooksScreen` calls `onEmptied` after the last delete; `LibraryScreen` focuses A02's `.pk-btn[data-form="main"]` in the layout effect of the render that shows A02.

## Touch-set & Test Plan

| Path                                    |
| --------------------------------------- |
| `uikit/src/start/BookGrid/motion.ts`    |
| `uikit/src/start/BookGrid/BookGrid.tsx` |
| `uikit/src/start/demo/BooksDemo.tsx`    |
| `src/polka/start/BooksScreen.tsx`       |
| `src/polka/start/BooksScreen.test.tsx`  |
| `src/polka/screens/library.tsx`         |
| `src/polka/screens/library.test.tsx`    |
| `e2e/polka-start-books.spec.ts`         |

- Reuse: tokens `--t-state`, `--t-move`, `--ease-out`, `--ease-spring`; `BookGrid`.
- Unit: hide + restore; only book kept; A02 focus after the last removal only.
- e2e: rAF-sampled Remove, Duplicate (kit and prod), reduced motion, M284 focus + Tab.
