## Implementation

- [x] 1. `frame/EditorFrame`, `frame/TableStandIn`: rows, inspector and tray slots, container, stand-in (whole-book line, blank spread fitted with insets 56 / 56 / 120 / 56) — `kit-next-frame-shell` A01–A03
- [x] 2. `frame/TopBar` with `BackButton`, `BookTitle` (button), `SizeButton`, `ModeSwitch`; Undo, Redo, More, Preview, Finish — `kit-next-frame-shell` top-bar positions
- [x] 3. `frame/SpreadBar` (Arrange and Design groups) — `kit-next-frame-shell` A02, A03
- [x] 4. `frame/demo/` (sample book, `FrameDemo` state) and `frame/scenarios/` (glob, A01–A03) — switch / Back test
- [x] 5. `pages/rd-frame.ts`: three features from the scenario files — registry test
- [x] 6. `e2e/kit-next-frame-shell.spec.ts`; `kit-next-index.spec.ts` built rows — all `kit-next-*` green

## Manual test scenarios

1. `#/feature/editor-chrome-toolbar` at 1440: switch scenarios Whole book, Spread, Design; the frame fills the card.
2. In Whole book press Design: inspector slot and one-line tray appear, SpreadBar Design; press Arrange, then Whole book: back to the whole book.
3. `#/full/editor-chrome-toolbar?scenario=Design` fills the window.
