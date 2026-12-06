## Decisions

1. `NoPhotosScreen({ folder, files, onChoose, onBack })` composes rd-start's `FirstRun`, `Steps one` / `Step`, `Button form="main"` + `Icon folder`, `SampleLine flush` + `Link`, so 01g's boxes follow A03's. `files: null` = the empty folder. No prints: a `display: contents` wrapper hides `.pk-print` in its own CSS; `start/` is not edited.
2. `noPhotosDemo(files)`: `StartScreen` + `StartBar`, no `EditorFrame`. `Choose a folder…` goes to the making as Start's does; the link to the books.
3. `keepsFolderDemo`: `BookDemo` on the whole book plus its own `ToastRegion` with the plain toast; no prop added to `BookDemo` (open beside, B5).
4. Scenario `start` is a BookStart (the type asks for one); the Start scenarios ignore it.
5. Tokens: the existing kit tokens only; none added.

## Touch-set & Test Plan

| File                                                              | Why                                   |
| ----------------------------------------------------------------- | ------------------------------------- |
| `uikit/next/src/book/NoPhotosScreen/NoPhotosScreen.tsx`           | the screen                            |
| `uikit/next/src/book/NoPhotosScreen/NoPhotosScreen.css`           | no prints                             |
| `uikit/next/src/book/demo/NoPhotosDemo.tsx`                       | both demos                            |
| `uikit/next/src/book/scenarios/book-making/05-no-photos.ts`       | BM05                                  |
| `uikit/next/src/book/scenarios/book-making/06-no-photos-empty.ts` | BM06                                  |
| `uikit/next/src/book/scenarios/book-making/07-keeps-folder.ts`    | BM07                                  |
| `e2e/kit-next-book-no-photos.spec.ts`                             | checks                                |
| `e2e/kit-next-book-paper.spec.ts`                                 | manifest pin moves to `missing-files` |

- e2e: BM05 boxes, fonts, colours (01g measure); no prints, no editor bar by paint; BM06 words; button and link; BM07 toast by paint. Skill `ui-review`, kit qa:quick. No unit tests (kit demo).
