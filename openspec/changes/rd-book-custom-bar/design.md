## Decisions

1. `book/demo/custom.ts` is pure: `customOf` compares `ownFrames` with the base layout (id without `~designed`) in mm of 560 × 210; a 1e-9 slack keeps exactly 0.5 mm the layout's.
2. `useLayouts` takes its row from exported `rowFor(spread, kept)`; not Custom → `fittingFor` unchanged. The Custom tile's id is the spread's layout id, so keep / step / selection / preview work unchanged.
3. `LayoutThumb` `own` → `data-own`; only `[data-own]` loses the lift (`Toolbar.css` untouched).
4. `BookDemo`: one `take()` for bar, keys and the sheet's `held.keep`. Custom and nothing taken → toast key `layout-gone` (Undo = `a.undo`); every take closes a standing one, and so does going back to Custom. A Custom spread on another layout gets `relaid` `made`; on its own it skips `clearOfText`. `BookStart.taken` (in `BookDemo.tsx`) takes a layout on mount.
5. UI: existing kit primitives only (`LayoutThumb`, `Tooltip`, `ToastRegion`, `--ink`); no new tokens. e2e covers empty, happy and interact; `ui-review` before push.

## Touch-set & Test Plan

| Path                                                         | Why         |
| ------------------------------------------------------------ | ----------- |
| `uikit/next/src/book/demo/custom.ts`                         | rule        |
| `uikit/next/src/book/demo/custom.test.ts`                    | unit        |
| `uikit/next/src/book/demo/useLayouts.ts`                     | row         |
| `uikit/next/src/book/LayoutThumb/LayoutThumb.tsx`            | `own`       |
| `uikit/next/src/book/LayoutThumb/LayoutThumb.css`            | no lift     |
| `uikit/next/src/book/demo/BookDemo.tsx`                      | take, toast |
| `uikit/next/src/book/scenarios/layouts-shuffle/09-custom.ts` | scenarios   |
| `e2e/kit-next-book-custom.spec.ts`                           | e2e         |
| `docs/roadmap/P5/rd-book-custom-bar.md`                      | item        |

- Reuse: `relaid`, `fittingFor`, `ToastQueue` keys.
- Tests: unit pins spec §4; e2e pins tile, tooltip, toast numbers, Undo and the `#/demo` walk.
