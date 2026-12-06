# rd-frame-shortcuts

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-frame-shortcuts
Status: done

## Scope

Redesign program stage `rd-frame`, item R4 (Owner 2026-12-05): the Shortcuts sheet in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-frame` (4.5, 4.6, board `02d`) and the Designer spec `rd-frame` (§3 row ShortcutsSheet, §4.5, §4.6, §5 A13, §6 R4, §7 R4, mock-up `mockup.png`); rd-foundation-1 §3 (a tall dialog scrolls inside, the title and × stay). Owner decisions D8 (no interface size), D9 and D10. Not here: Settings (stage `rd-settings`), the Preview layer (R9), keys a later stage brings.

- [x] `uikit/next/src/frame/ShortcutsSheet/`: a dialog on the scrim (`role="dialog"`, `aria-modal`, `aria-label="Shortcuts"`), 936 wide, padding 30 36 28, radius 12, `--shadow-dialog`, × at the top right, title 800 26; three columns 261.33 wide, 40 apart; heads 34 tall 600 13 (14 above a second head); rows 29 tall with a hairline above, 12.5 / 400, key caps at the right, words between caps 11.5 `--ink-3`, gap 6
- [x] `shortcuts.ts`: the 28 rows of `02d` in its order and groups, without `Open the spread`, `Previous, next spread`, `Shuffle the spread`; on macOS (`?platform=mac` in the kit) caps read ⌘ ⇧ ⌥ ⌫ in the order ⌥ ⇧ ⌘
- [x] Opens from the "…" menu's `Shortcuts` row and with `?` (not while a field has focus); Esc, × and a click on the scrim close; focus goes to × and returns to the opener
- [x] Under 1100 (the frame's container) two columns: sheet `min(640px, 100% − 32px)`, columns 264, Anywhere / View / Whole book and spreads / Photos in the first, Design in the second; 682.52 tall; in a short frame the sheet scrolls inside with the title and × in place
- [x] Scenario A13 Shortcuts (A01 with the sheet open); `e2e/kit-next-frame-shortcuts.spec.ts`
- **Browser check:** `/uikit/next/#/feature/editor-chrome-toolbar`: A13 in the card; `?` and the "…" menu's `Shortcuts` row open the sheet; Esc closes it and the focus is back on the opener
- **Done when:** `e2e/kit-next-frame-shortcuts.spec.ts` green on `#/full/editor-chrome-toolbar?scenario=…`: at 1440 × 900 the sheet 936 × 538.52 at x 252, y 180.73, columns 261.33 at x 288, 589.33, 890.66, 28 rows 29 tall, none of the three dropped rows; `?` opens it, not in the rename field; Esc closes, focus returns; `?platform=mac` shows ⌘; at 1024 two columns, the sheet 640 × 682.52; at 1024 × 500 it scrolls inside; the sheet's paint checked once by a clipped screenshot; sizes ≤ 0.5 px, colours exact; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
