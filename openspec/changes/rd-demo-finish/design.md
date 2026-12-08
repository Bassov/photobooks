## Decisions

1. `BookPart` always mounts the whole book and a spread in Arrange inside `UploadsHost` + `FinishDemo`, through a
   new optional `under` render prop (rd-book's `BookDemo` with the sheet's `finish` button props and toast queue):
   opening and closing the sheet never remounts the frame. Without `under`, `FinishDemo` draws `FrameDemo` as today.
2. Rows, lede, title and facts are read from the live session each render (`checkOf`, `factsOf`); `FinishDemo`
   reads them from its `start` prop, which never changes outside the demo.
3. `keepFinish` is written by effects on the kept values only (Options, PDF, uploads), never on a new `walk`;
   `finish(open)` from the open / close handlers.
4. `show(to)` writes the place, then `BookPart` starts the frame again from the session; `settings:hosting` is
   `toSettings("Hosting", "book")`.
5. No new visuals or tokens: the kit's sheet, bar and cards are reused (`ui-review` N/A beyond a smoke).

## Touch-set & Test Plan

| File                                         | Why                            |
| -------------------------------------------- | ------------------------------ |
| `uikit/next/src/demo/joins.ts`               | `finish`, `keepFinish`, `show` |
| `uikit/next/src/demo/book.ts`                | `checkOf(open)`                |
| `uikit/next/src/demo/parts/BookPart.tsx`     | the sheet over the book frame  |
| `uikit/next/src/book/demo/BookDemo.tsx`      | `finish` / `toasts` props      |
| `uikit/next/src/finish/demo/FinishDemo.tsx`  | `under`, `onShown`, joins      |
| `uikit/next/src/finish/demo/FinishCards.tsx` | notes `folder`, `pdf`          |
| `uikit/next/src/finish/demo/UploadsHost.tsx` | `onUploads`                    |
| `uikit/next/src/finish/demo/state.ts`        | `title`, `facts`               |
| `uikit/next/src/demo/joins.test.ts`          | unit: joins                    |
| `uikit/next/src/demo/book.test.ts`           | unit: `checkOf`                |
| `e2e/kit-next-demo-finish.spec.ts`           | e2e per join, stays one, paint |

- Tests: unit for the joins and `checkOf`; e2e happy, empty (row gone) and interact cases.
