# rd-foundation-links-cards

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-links-cards
Status: done

## Scope

Redesign program stage `rd-foundation`, item F14 (Owner 2026-12-05): three new cards on the new kit's components page, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-foundation` and `rd-foundation-1` (mock-up `19b`), the Designer specs `rd-foundation` (card rules, Link / crumb / bar looks) and `rd-foundation-1` (section 2 under the pointer, section 4 the F14 cards, section 5 the F14 check; the second wins). Owner decisions D8 (no interface size), D9 (no Cyrillic in the new typefaces) and D10 (no "Collapse all", no folded groups, no filters).

- [x] "Links under the pointer" (span 12) right after "Links, keys, rules, labels", no side row: a state matrix (name column 150) of Link, Quiet link, Crumb, Action on ink × Default, Hover, Focus from the keyboard, Disabled, "–" where a state does not exist (only Link has Disabled); specimens are the live `Link`, `Toast` action and the kit's crumb look with forced states
- [x] "Screen shot on the index" (span 6) right after "Toolbars": the index's screen shot at Default, Hover (lifted 2 px, the object shadow) and Focus (ring radius 4)
- [x] "In the bar and at a page's end" (span 6) right after it: line 1 the bar's entries (current; one under the pointer) and the way on under the pointer; line 2 the two select specimens, "In a narrow window: one select for a list" (the page button at rest and open) and "Scenarios that do not fit the strip" (the scenario select reading `Hidden 42 %` and its place `4 of 7`); no "Collapse all" line
- [x] Each card is its own file under `uikit/next/src/components-page/sections/` (import.meta.glob), forced states local to the card; `uikit/next/src/ui/**`, `uikit/next/src/kit/**` and the old kit untouched
- [x] `e2e/kit-next-links-cards.spec.ts`: the three cards in order after their named cards, spans 12 / 6 / 6 at 1440 and one column at 1024; the matrix 4 × 4 with "–" in the right cells; each forced specimen equals the live component in its real state (real pointer hover, Tab focus), colours exact and sizes ≤ 0.5 px: Link hover, focus ring, crumb hover, index shot hover / focus, bar entry current / hover, the page button at rest and open, the scenario select and `4 of 7`; the open page button's ring checked on paint (clipped screenshot)
- **Browser check:** `/uikit/next/#/components/links` at 1440 and 1024: the three cards, their states as drawn in `19b`
- **Done when:** `e2e/kit-next-links-cards.spec.ts` and the other `e2e/kit-next-*.spec.ts` green, `pnpm uikit:build && pnpm uikit:qa:quick` green, `uikit/src/**` and `uikit/scripts/qa.mjs` untouched
