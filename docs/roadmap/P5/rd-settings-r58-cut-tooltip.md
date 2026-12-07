# rd-settings-r58-cut-tooltip

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-settings-r58-cut-tooltip
Status: done

## Scope

Round 58 of `rd-settings` (Designer parity p2 2026-12-07, Must M194), kit only (`uikit/next/src/settings/**`).

- [ ] A cut shop name gets the kit `Tooltip` (placement bottom, offset 8, only when cut) and no native `title`: the
      card head `.pk-shop-name` (`settings/ShopCard`) and the shop list row names (`settings/ShopList`), through
      `settings/CutText`.
- [ ] Every other cut name in `uikit/next/src/settings/**` with a `title` or a bare ellipsis goes through CutText,
      or the PR lists it as left out with a reason.
- [ ] Settings e2e: hovering a cut name (card head and list row) shows exactly one `[role=tooltip]` with the full
      name below it, 8 px gap (±1), visible by `elementsFromPoint` at its centre; a name that fits shows none;
      neither element has a `title`.
- **Browser check:** `/uikit/next/#/full/settings-print-shops`, rename the shop to a long name, hover the card
  head and the row in `Your print shops`.
