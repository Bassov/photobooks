# rd-frame-menu-narrow

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-frame-menu-narrow
Status: done

## Scope

Redesign program stage `rd-frame`, item R3 (Owner 2026-12-05): the top bar's "…" menu and its narrow rules in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-frame` (4.4, 4.5, boards `02c`, `03b`, `30` rows 7–8) and the Designer spec `rd-frame` (§2 tree, §3 rows MoreMenu and the top bar, §4.4, §4.5, §5 A10–A12, §6 R3, §7 R3); rd-foundation-1 §3 (a tall menu scrolls inside). Owner decisions D8 (no interface size), D9 and D10. Not here: the Shortcuts sheet (R4; its row is a stand-in), the Preview layer (R9), Settings (stage `rd-settings`).

- [x] `uikit/next/src/frame/MoreMenu/`: F8 `Menu` under the "…" button, 8 px, right edges in line, 188 wide; the button `--tint-on` while open; rows `Shortcuts` (key `?`), `Settings`; under 900 `Preview`, a rule, then the two (Preview off while the book is made)
- [x] The frame's width rules as container queries on `editor`: under 1100 the size button says the size alone (tooltip `<size>, <n> pages. Book settings`) and `Saved` is not shown (the other three words are); under 900 the way back is its arrow (30 × 30, the word in a tooltip) and Preview leaves the bar
- [x] Scenarios A10 Window 1024 and A11 Window 880 (the frame 1024 × 768 / 880 × 768 centred on the stage), A12 More menu (A01 with the menu open)
- [x] `e2e/kit-next-frame-menu-narrow.spec.ts`; scenario count pins in `e2e/kit-next-frame-shell.spec.ts`
- **Browser check:** `/uikit/next/#/feature/editor-chrome-toolbar`: A10–A12 in the card; the "…" menu opens under its button; at 880 Preview is the menu's first row
- **Done when:** `e2e/kit-next-frame-menu-narrow.spec.ts` green on `#/full/editor-chrome-toolbar?scenario=…` at 1440 × 900: menu box 188 × 68 at x 1062, y 53 and its rows (28 tall, x 1068, y 59 and 87), the button `--tint-on` while open; at 1024 size button 98, switch x 431, Undo 720, Finish 939, no `Saved`; at 880 back 30 × 30, title x 56, switch x 359, Finish 795, no Preview in the bar and `Preview` the menu's first row above a rule; at 1024 with `Unsaved changes` the title is cut and nothing overlaps (checked by paint); the rename field at 1024 is not wider than the title's room; sizes ≤ 0.5 px, colours exact; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
