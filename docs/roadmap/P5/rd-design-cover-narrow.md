# rd-design-cover-narrow

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-cover-narrow
Status: done

## Scope

Redesign program stage `rd-design`, item D21 (after D9, D18, D19; rd-frame's R3 narrow rules and R4
`shortcuts.ts`; rd-cover's cover and endpaper tables): the Cover and the Endpaper in Design, the inspector hidden
with `I`, Design in a narrow and a short window; kit only, new tree `uikit/next/` only. Design: the Studio hand-off
`rd-design` 4.9 and the Designer spec `rd-design` (4.9, 4.10 _The inspector hidden with `I`_ and _Narrow and
short_; 5 `design-cover-narrow` DV01–DV05, `inspector` IN12, IN13; 6 D21; 7 D21). Owner decisions D8 (no
interface size), D9, D10.11. Not here: crop (D20), the widths pages (D22).

- [ ] On the Cover and the Endpaper in Design: rd-cover's screen, bar and tray, no inspector, no Design tools, no
      rulers; the mode switch still reads Design; paging on to a spread brings Design back with its inspector
- [ ] At 1024 and 880 wide the inspector stays 300 wide, the spread is fitted to the table and the Design bar sits
      inside the table
- [ ] `I` closes and opens the inspector slot at once (the table takes its width: 1440 at 1440 × 900); the row `I`
      stands in Shortcuts, group `Design`
- [ ] In a short window (1024 × 768) the inspector's header stays while its sections scroll inside the slot
- [ ] Scenarios DV01–DV05 on a new `design-cover-narrow` page and IN12, IN13 on the `inspector` page
- **Browser check:** `/uikit/next/#/full/design-cover-narrow?scenario=The%20Cover%20in%20Design` at 1440 × 900:
  no inspector and no Design tools on the cover, the switch reads Design; paging to a spread brings the inspector
  back; `I` hides and shows it; at 1024 × 768 the inspector's sections scroll under a header that stays.
- **Done when:** new `e2e/kit-next-design-cover-narrow.spec.ts` green for DV01–DV05, IN12, IN13 and the D21 check
  line at their window sizes (≤ 0.5 px; the inspector's absence on the cover checked by paint once);
  `e2e/kit-next-index.spec.ts`, `e2e/kit-next-pages.spec.ts`, the existing `e2e/kit-next-design-*.spec.ts` and the
  frame specs that cover `shortcuts.ts` / the Shortcuts dialog green; `pnpm uikit:build && pnpm uikit:qa:quick`
  green; `uikit/src/**` untouched
