# rd-frame-shell

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-frame-shell
Status: done

## Scope

Redesign program stage `rd-frame`, item R1 (Owner 2026-12-05): the editor's frame at rest in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-frame` and the Designer spec `rd-frame` (§1, §2 tree, §3 rows EditorFrame, TopBar, BackButton, BookTitle button, SizeButton, ModeSwitch, SpreadBar, Table stand-in, §4, §5, §6 R1, §7 R1). Owner decisions D8 (no interface size), D9 and D10.

- [x] `uikit/next/src/frame/`: `EditorFrame` (rows bar 56, table, tray; inspector slot 300 in Design; container `editor`), `TopBar` at rest (`BackButton`, `BookTitle` button, `SizeButton`, `ModeSwitch`, Undo, Redo, More, Preview, Finish), `SpreadBar` (pager + the two foundation groups), `TableStandIn`, empty tray slots (full 98, one line 40)
- [x] Sample book and demo state under `frame/demo/`; scenarios as files `frame/scenarios/<slug>/<nn>-<name>.tsx` collected by `import.meta.glob`; A01 Whole book, A02 Spread, A03 Design
- [x] `pages/rd-frame.ts` written once with the three features (`editor-chrome-toolbar`, `editor-shell-filmstrip`, `photo-bar`), built and listed from their scenario files
- [x] `e2e/kit-next-frame-shell.spec.ts`
- **Browser check:** `/uikit/next/#/feature/editor-chrome-toolbar` at 1440: the three scenarios in the card; Full view of each; the switch changes Arrange / Design and the layout; Back goes to the whole book
- **Done when:** `e2e/kit-next-frame-shell.spec.ts` green on `#/full/editor-chrome-toolbar?scenario=…` at 1440 × 900: TopBar positions (back x 16, title x 100 / 136 after "Whole book", switch 162 × 34 at x 639, Undo 1136, Redo 1176, More 1216, Preview 1262 85 × 34, Finish 1355 69 × 34; bar 56), EditorFrame rows, SpreadBar 48 tall 16 px above the table's lower edge (the Studio's 491.38 in Design and 650.38 in Arrange less the 4.38 px by which the self-hosted font sets the pager's "7–8 / 26" narrower: 487 / 646, every other part the Studio's) in A01–A03; the switch changes the mode and the layout (Design: inspector slot 300, table 1140 × 804, one-line tray slot 40); sizes ≤ 0.5 px, colours exact; the frame in the demo card checked by paint; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
