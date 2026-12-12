## Decisions

1. Colour and ratio by address: `toneOf(src)` / `ratioOf(src)` in `frame/demo/sampleBook.ts` read the sample data for any width; no photo type grows a field (Carried holds only `src`).
2. Each place puts `groundOf(toneOf(src))` on the element that clips its picture and draws L1's `Picture`; `Carried` adds a ground beside each print, keeping the pinned `img`.
3. `Fit`: the ground is the picture's own box (the img's box fitted to `ratioOf`, placed by the focus, inside the crop), not the slot.
4. `photoUnder` takes `data-ratio` from the data before `naturalWidth`.
5. Scenarios wrap the demo in `PictureHold` (`heldDemo`).

## Touch-set & Test Plan

| File                                                                      | Why            |
| ------------------------------------------------------------------------- | -------------- |
| `uikit/next/src/frame/demo/sampleBook.ts`                                 | helpers        |
| `uikit/next/src/frame/demo/sampleBook.test.ts`                            | unit           |
| `uikit/next/src/book/SpreadPaper/SpreadPaper.tsx`                         | frame          |
| `uikit/next/src/book/SpreadPaper/SpreadPaper.css`                         | Fit box        |
| `uikit/next/src/ui/PhotoTile/PhotoTile.tsx`                               | tile           |
| `uikit/next/src/ui/PhotoTile/PhotoTile.css`                               | tile           |
| `uikit/next/src/frame/Tray/Tray.tsx`                                      | tone           |
| `uikit/next/src/design/Inspector/PhotoSection.tsx`                        | thumb          |
| `uikit/next/src/design/Inspector/Inspector.css`                           | thumb          |
| `uikit/next/src/book/Carried/Carried.tsx`                                 | print          |
| `uikit/next/src/book/Carried/Carried.css`                                 | print          |
| `uikit/next/src/frame/PhotoBar/PhotoPiece.tsx`                            | piece          |
| `uikit/next/src/book/PhotoInFrame/PhotoInFrame.tsx`                       | ratio          |
| `uikit/next/src/book/demo/heldDemo.tsx`                                   | hold           |
| `uikit/next/src/book/scenarios/tray-photos/08-photos-arriving.ts`         | scenario       |
| `uikit/next/src/book/scenarios/spread-list-panel/14-photos-arriving.ts`   | scenario       |
| `uikit/next/src/book/scenarios/pasteboard-workspace/06-photo-arriving.ts` | scenario       |
| `e2e/kit-next-demo-wait-paper.spec.ts`                                    | checks         |
| `e2e/kit-next-lists.spec.ts`                                              | `data-pic`     |
| `e2e/kit-next-frame-tray.spec.ts`                                         | `data-pic`     |
| `e2e/kit-next-rd-frame-tray-demo.spec.ts`                                 | `data-pic`     |
| `e2e/kit-next-book-paper.spec.ts`                                         | run, unchanged |

- Reuse: `Picture`, `PictureHold`, `groundOf`, `photoNet`; tokens `--table`, `--t-move`, `--ease-out` (no new token).
- Tests: unit helpers; e2e waiting (empty), arrived (happy), pan / reopen (interact), paint probes. `ui-review` before push.
