## Decisions

1. `.pk-demo-win`: `contain: layout paint`, `container: pk-win / size`, `--pk-win-h: calc(100vh - 36px)`; spec 8
   checked: popovers keep their place, no `translateZ(0)`. `DemoPage`'s `UNSAFE_PortalProvider` returns the window.
2. `kit/win.ts`: `winOf(el)` (closest `[data-pk-win]`), `winBox(el)` (its client box, else the viewport).
3. `Carried` and `FrameMenu` take the window from `useUNSAFE_PortalContext()`, portal into it (else `body`) and
   subtract its corner; the carry hooks keep client px. The menu's point is `absolute` there: react-aria reads a
   `fixed` trigger as viewport px (36 px low).
4. `TrayHandle` and `useFrameGap` measure by `winBox`. `ToastRegion` (`ui/`, off limits) stays in `body`: the
   window spans the viewport's width and bottom, so its toast's rect is the same.
5. The compare target is `#/full/demo` (same session, product alone) at W × (H − 36).
6. No new tokens (`--pk-win-h` is kit-local); empty, happy and interact are the e2e's.

## Touch-set & Test Plan

| Path                                            | Why           |
| ----------------------------------------------- | ------------- |
| `uikit/next/src/kit/win.ts`                     | helper        |
| `uikit/next/src/kit/win.test.ts`                | unit          |
| `uikit/next/src/styles/base.css`                | root var      |
| `uikit/next/src/demo/DemoPage.tsx`              | portal        |
| `uikit/next/src/demo/DemoPage.css`              | window box    |
| `uikit/next/src/frame/Tray/Tray.tsx`            | handle        |
| `uikit/next/src/frame/Tray/Tray.css`            | tile          |
| `uikit/next/src/frame/demo/toasts.ts`           | gap           |
| `uikit/next/src/book/Carried/Carried.tsx`       | window        |
| `uikit/next/src/design/FrameMenu/FrameMenu.tsx` | window        |
| `e2e/fixtures/demoWindow.ts`                    | compare (X13) |
| `e2e/kit-next-demo-window.spec.ts`              | Done-when     |

- e2e at 1440 × 900 and 1024 × 768; `kit-next-frame-*`, `-book-*carry`, `-design-menu`, `-demo-*` unchanged.
