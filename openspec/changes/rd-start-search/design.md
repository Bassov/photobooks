## Decisions

1. The query lives in `BooksDemo`'s `Live`; `BooksHead` passes it as the controlled `value` of F4 `SearchField`. × and Esc are React Aria's (`onChange("")`, focus stays).
2. Pure `matchBooks` (`BooksHead/search.ts`): trimmed, lower-cased, anywhere in the title; applied after `sortBooks`, so the order is kept.
3. `NoMatch` (`query`, `count`, `onClear`) = F7 `EmptyState` + F2 `Link`; values from Spec §3; `count === 1` gives the one-book line.
4. A persistent `aria-live="polite"` region holds only `NoMatch`; the grid is not rendered while nothing matches.
5. `Clear the search` focuses the input found under `BooksHead`'s root ref (`SearchField` forwards no input ref; `ui/**` is not ours).
6. Scenarios B07, B08 and B14 (one-book library) as files; the `pages/rd-start.ts` note is a follow-up.

## Touch-set & Test Plan

| Path                                                                 | Why                              |
| -------------------------------------------------------------------- | -------------------------------- |
| `uikit/next/src/start/BooksHead/BooksHead.tsx`                       | controlled query, ref            |
| `uikit/next/src/start/BooksHead/search.ts`                           | filter                           |
| `uikit/next/src/start/NoMatch/NoMatch.tsx`                           | new                              |
| `uikit/next/src/start/NoMatch/NoMatch.css`                           | new                              |
| `uikit/next/src/start/demo/BooksDemo.tsx`                            | wiring                           |
| `uikit/next/src/start/demo/books.ts`                                 | `query?`                         |
| `uikit/next/src/start/scenarios/recents-home/07-search.tsx`          | B07                              |
| `uikit/next/src/start/scenarios/recents-home/08-search-no-match.tsx` | B08                              |
| `uikit/next/src/start/scenarios/recents-home/14-one-book.tsx`        | B14                              |
| `e2e/kit-next-start-search.spec.ts`                                  | S4 check                         |
| `e2e/kit-next-start-books.spec.ts`                                   | scenario-list pin grows by three |

Tests: no unit runner covers `uikit/next`; `e2e/kit-next-start-search.spec.ts` locks happy (B07), empty (B08 boxes, words, paint; B14 one-book line) and interact (per key, case-blind, ×, Esc, `Clear the search` focus).
