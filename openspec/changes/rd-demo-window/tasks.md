## Implementation

- [x] 1. `kit/win.ts` `winOf` / `winBox` + `win.test.ts`; `--pk-win-h` in `styles/base.css`
- [x] 2. `.pk-demo-win` box (`contain: layout paint`, `container`, `--pk-win-h`) and `UNSAFE_PortalProvider` in `DemoPage`
- [x] 3. `Tray.css` tile by `--pk-win-h`; `TrayHandle` and `toasts.ts` `useFrameGap` by `winBox`
- [x] 4. `Carried` and `FrameMenu` portal into the window and subtract its corner; the menu's point `absolute` there
- [x] 5. `e2e/fixtures/demoWindow.ts` (`expectSameAsFull`, `hitsAlongStrip`) and `e2e/kit-next-demo-window.spec.ts`

## Manual test scenarios

1. `/uikit/next/#/demo`, Spread: carry a tray photo over the paper and drop it on a frame (the toast counts).
2. Design: right click a frame; the menu opens at the pointer, the strip unpainted.
3. Books: a tile's `…` › `Remove…`; the strip's select does not open; Cancel; the select works.
4. Finish and Settings: the strip's select moves to another place.
