## Implementation

- [ ] 1. Route, title, bar and nav: `router.ts` (`archive` route, `href.archive`, `href.frozen`), `title.ts`, `App.tsx`,
      `KitBar.tsx`, `500-menus.tsx`; the index cell opens `#/archive`.
- [ ] 2. `OutLink` optional `rel` (default `noreferrer`).
- [ ] 3. `ArchivePage.tsx` + `ArchivePage.css` per Spec 3.2 / 3.3, opens at its top; four pictures copied byte for
      byte (sha256 per Spec 3.4).
- [ ] 4. Credits: second Photographs note in `CreditsPage.tsx`, `## archive` in `shots/CREDITS.md`.
- [ ] 5. `e2e/kit-next-archive.spec.ts`: the 10 checks of Spec 5 (pointer and focus by paint).
- [ ] 6. Pins: `kit-next-index`, `-overlays`, `-pages`, `-selects`, `-tree`, `-foundation-r57`, `-start-shell`.

## Manual test scenarios

1. `/uikit/next/#/archive` at 1440 × 900: two columns of doors, no page scroll; the bar's Archive entry is current.
2. Hover a door's picture: it lifts and the link underline turns full ink; Tab: picture, link, door by door.
3. Click a door's link: the frozen page opens in a new tab; the kit tab stays on `#/archive`.
4. 390 × 844: picture 140 beside the name and link, the line under; the bar button reads `Archive`.
