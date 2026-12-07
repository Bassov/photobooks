## Implementation

- [x] 1. `kit/win.ts` `winOf` / `winBox` + `win.test.ts`; `--pk-win-h` in `styles/base.css`
- [x] 2. `.pk-demo-win` box (`contain: layout paint`, `container`, `--pk-win-h`) and `UNSAFE_PortalProvider` in `DemoPage`
- [x] 3. `Tray.css` tile by `--pk-win-h`; `TrayHandle` and `toasts.ts` `useFrameGap` by `winBox`
- [x] 4. `Carried` and `FrameMenu` portal into the window and subtract its corner; the menu's point `absolute` there
- [x] 5. `e2e/fixtures/demoWindow.ts` (`expectSameAsFull`, `hitsAlongStrip`) and `e2e/kit-next-demo-window.spec.ts`

Evidence: `kit-next-demo-window.spec.ts` 13 passed (both sizes); `kit-next-frame-*`, `kit-next-book-carry`,
`kit-next-book-spread-carry`, `kit-next-design-menu*`, `kit-next-demo-*` 174 passed unchanged; specs pinning
`.pk-carried` / the tray (`book-drop-places`, `cover-drop`, `cover-endpaper-photo`, `design-draw-copy`) 29 passed;
`win.test.ts` 4 passed; `uikit:qa:quick` 63 passed; `test:e2e:quiet e2e/kit e2e/design-r e2e/cover-stage
e2e/a5-fit` 1913 / 1915 (the two, `kit-interface-size:262` and `kit-next-demo-page:198`, then 6 / 6 at
`--repeat-each=3`).

## Manual test scenarios

1. `/uikit/next/#/demo`, Spread: carry a tray photo over the paper and drop it on a frame (the toast counts).
2. Design: right click a frame; the menu opens at the pointer, the strip unpainted.
3. Books: a tile's `…` › `Remove…`; the strip's select does not open; Cancel; the select works.
4. Finish and Settings: the strip's select moves to another place.

OK (kit-only: `manual-qa` drives the product's editor, not the kit; each scenario is walked by
`e2e/kit-next-demo-window.spec.ts` with real pointer and keys, plus `uikit:qa:quick`).
