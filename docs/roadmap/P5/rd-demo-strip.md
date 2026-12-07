# rd-demo-strip

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-demo-strip
Status: done

## Scope

Redesign program stage `rd-demo`, item X2 (after X1 `rd-demo-session`): the demo's strip of kit chrome on a bare
`#/demo` page with an empty window, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-demo` 4.1
(`_demo.js` `strip`, `placesMenu`, `moreMenu`; `kit.css` `.ks-dm*`) and the Designer spec `rd-demo` 2, 3, 4.2 (the
`data-*` hooks, the tab title), 6 X2, 7 X2. Owner decisions D8 (no interface size), D9, D10.11. Not here: the
product's window (X3), the address `?scenario=` / `&note=` / `&still=1` (X3), `#/full/demo` (X3), the index's
`Open the demo` (X3), any stage's wiring (X4–X13).

- [ ] `demo/Strip/`: `DemoStrip` (crumbs of `kit/PageParts`, `PlaceSelect`, `Its page in the kit`, `StripLine`,
      `Start over`, `Full view`), `StripMore` (`…` menu), from the kit's `ui/Select`, `ui/Menu`, `ui/Link`,
      `ui/IconButton`, `ui/Tooltip`, `ui/Icon`; class prefix `pk-demo`; section 3's boxes at 1440
- [ ] Forms by the strip's own width (`ResizeObserver` → `data-form`): `wide` ≥ 900, `narrow` 720–899 (`…` menu),
      `phone` < 720 (the crumbs one `UI kit` arrow, the select to `…`, the line visually hidden)
- [ ] The line: a note (6 s, 120 ms fade in, none under reduced motion), then the place's standing line (`site`
      with `Back to Polka`, `unsupported`); cut with an ellipsis, the whole text in the kit's tooltip only while cut
- [ ] The select drives `jump(place)`; `Start over` → `startOver()`; `Full view` → `#/full/demo`; `Back to Polka`
      → `backToPolka()` (new in `demo/session.ts`: from the select, Books; from Finish, the book with the sheet open)
- [ ] `demo/DemoPage.tsx`: the strip over an empty window; `.pk-demo` carries `data-place`, `data-screen`,
      `data-form`; `kit/App.tsx` routes `#/demo` to it without the `KitBar`; tab title `Demo, Polka UI kit`
- **Browser check:** `/uikit/next/#/demo` at 1440, 880 and 390 wide: the strip as boards `59`, `59e`, `61`; open
  the select, pick `Published site`, open `…`.
- **Done when:** new `e2e/kit-next-demo-strip.spec.ts` green: at 1440 the boxes of spec section 3's table; the
  select open (list x 114, y 36, 212 × 331, the present row on `--fill` with the tick); a note 12.5 / 500 `--ink`; a
  standing line 12.5 / 400 `--ink-2` with its link 10 after; forms at 899 / 900 and 719 / 720; `…` menu 212 wide,
  right edges together, 96 and 135 high; hit areas 36; the cut line's tooltip. Existing `e2e/kit-next-*` unaffected;
  `uikit/src/**` untouched; `pnpm uikit:build && pnpm uikit:qa:quick` green
