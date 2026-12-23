## Decisions

1. A press or a key on a photo bar starts a new Undo step (`useStepPerPress`), the Design panel's `PhotoPanel` rule: one drag of Zoom, one key, one double click, one step each.
2. A window capture listener filtered by the bar: the kit's Shift + arrow handler is a React capture handler (run at the root), ahead of any listener on the bar. No kit change (no `onZoomEnd`).
3. Cover / endpaper: the press runs the hooks' `release()`. Frame: `zoomPhoto` takes a history key, renewed by `PhotoBarHost` on a press (keyless, it merged on `crop:<spread>:<frame>`).

## Touch-set & Test Plan

| File                                              | Why                      |
| ------------------------------------------------- | ------------------------ |
| `src/polka/editor/frame/useStepPerPress.ts`       | the listener             |
| `src/polka/editor/frame/useStepPerPress.test.tsx` | unit                     |
| `src/polka/cover/CoverPhotoHost.tsx`              | cover bar                |
| `src/polka/cover/EndpaperScreen.tsx`              | endpaper bar             |
| `src/polka/editor/spread/PhotoBarHost.tsx`        | frame bar key            |
| `src/polka/editor/spread/PhotoBarHost.test.tsx`   | unit: keys, double click |
| `src/polka/editor/spread/photoActions.ts`         | `zoomPhoto` key          |
| `src/polka/editor/spread/photoActions.test.ts`    | unit: two keys two steps |
| `e2e/polka-zoom-undo-steps.spec.ts`               | e2e: cover, endpaper     |
| `e2e/polka-photo-bar.spec.ts`                     | A3: two keys, two Ctrl Z |
| `src/polka/cover/CoverPhotoHost.test.tsx`         | unit: press ends step    |
| `src/polka/cover/EndpaperScreen.test.tsx`         | unit: key a step         |

- Reuse: `release()`; `dispatchBookOp`'s history key.
- Tests: unit above; e2e fails with the hosts reverted to main.
