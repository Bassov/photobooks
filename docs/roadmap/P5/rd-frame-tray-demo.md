# rd-frame-tray-demo

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-frame-tray-demo
Status: done

## Scope

- [x] The new kit's `editor-chrome-toolbar` page paints the photo tray in every scenario that has one: the full tray 1440 × 98 in Whole book, Spread and Window 1024 (mock-ups `02`, `03`, `03b`: `Photos`, `34 of 38 placed`, `3 low-res`, Unplaced, the sort, the strip, `Fill empty frames`, the folder button), the one line with `Show photos` in Design (`05`), and the reading row in Making the book (`30` / `31` row 1). The shared demo `uikit/next/src/frame/demo/FrameDemo.tsx` mounts the existing `Tray` / `TrayLine` components (Designer parity rd-frame M166, tracker M174).
- [x] `e2e/kit-next-rd-frame-tray-demo.spec.ts` checks, per scenario, painted pixels of a clipped `locator.screenshot()`, the mock-up's geometry (≤ 0.5 px) and words.
- **Browser check:** kit `#/feature/editor-chrome-toolbar` at 1440 × 900: the tray is drawn under the spread in Whole book / Spread / Window 1024, the one line in Design, the reading row in Making the book.
