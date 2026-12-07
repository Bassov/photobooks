## Decisions

1. `design/demo/fill.ts` is pure: the book's empty frames in page order (page by the frame's middle, then top,
   then left), the tray's unplaced photos in its order, the roadmap's sentences, the off reason (no empty frame
   first). `useFill` makes it one Undo step over this spread and the kept ones; its toast joins the clipboard's
   queue (one `ToastRegion`).
2. `Tray` gets an optional `fill` prop: off is `aria-disabled` (rd-frame's off look, focusable) with the reason as
   the kit's `Tooltip`; without the prop nothing changes.
3. Layout keys: pages 7–8 suit five layouts from rd-book's data (imported read-only), `Hero + grid` second; a
   layout fits when it has a frame for every photo. One Undo step `Change layout`; the frames move with rd-book's
   240 ms spring (`data-moving`); the status line's name is `<b>` (600 ink).
4. Everything comes from the existing kit: `--off`, `--ink-3`, `--ease-spring`, `Tooltip`, `ToastRegion`,
   `StatusLine`; no new tokens.

## Touch-set & Test Plan

| File                                                          | Why              |
| ------------------------------------------------------------- | ---------------- |
| `uikit/next/src/design/demo/fill.ts`                          | pure fill        |
| `uikit/next/src/design/demo/useFill.ts`                       | step + toast     |
| `uikit/next/src/design/demo/layouts.ts`                       | Design's layouts |
| `uikit/next/src/design/demo/useLayoutKeys.ts`                 | keys + line      |
| `uikit/next/src/design/demo/DesignDemo.tsx`                   | wiring           |
| `uikit/next/src/design/demo/state.ts`                         | start fields     |
| `uikit/next/src/design/demo/spreads.ts`                       | export ids       |
| `uikit/next/src/design/DesignSurface/DesignSurface.tsx`       | `moving`         |
| `uikit/next/src/design/DesignSurface/DesignSurface.css`       | motion           |
| `uikit/next/src/frame/Tray/Tray.tsx`                          | `fill` prop      |
| `uikit/next/src/frame/Tray/Tray.css`                          | off look         |
| `uikit/next/src/design/scenarios/photos-in-design/06-fill.ts` | PD06–PD09        |
| `uikit/next/src/pages/rd-design.ts`                           | notes            |
| `e2e/kit-next-design-fill-layouts.spec.ts`                    | checks           |

- Tests: e2e only (kit demo) — every D19 check line, PD06–PD09 boxes ≤ 0.5 px, a toast's paint once.
