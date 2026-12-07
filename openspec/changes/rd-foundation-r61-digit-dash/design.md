## Decisions

1. Primitives wrap only `string` text in the existing `ui/NumRange` (`.pk-nd`, no new tokens or CSS): `ListRow` facts, `MenuItem` label, `MenuHeading`, `Toast` `text` and `more`. ReactNode children pass through as given. `NumRange` returns the string itself when there is no digit range, so plain texts keep the same DOM.
2. `.pk-nd` holds a real `–`, so text and copies are unchanged; but its inline-block makes Chromium compute names from content as `60 – 61`. Menu items whose string has a range get `aria-label` = the string, and the `Pages 60–61` button an `aria-label`, so names that specs and the trigger-labelled menu use stay `Pages 60–61`. Section headings, list rows and toast regions keep the spaced name (same speech).
3. Components page: the Toolbars pager passes `<NumRange>` like `frame/SpreadBar`; the `Pages 60–61` field button in `500-menus.tsx` wraps its label (Button is out of lane, so the caller wraps).

## Touch-set & Test Plan

| File                                                       | Why                                   |
| ---------------------------------------------------------- | ------------------------------------- |
| `uikit/next/src/ui/List/List.tsx`                          | facts through NumRange                |
| `uikit/next/src/ui/Menu/Menu.tsx`                          | item label + heading through NumRange |
| `uikit/next/src/ui/Toast/Toast.tsx`                        | text + more through NumRange          |
| `uikit/next/src/components-page/sections/250-toolbars.tsx` | pager label                           |
| `uikit/next/src/components-page/sections/500-menus.tsx`    | `Pages 60–61` button label            |
| `e2e/kit-next-foundation-r61.spec.ts`                      | new spec                              |

- Moved pins: none expected; any spec whose pin moves is added here by exact path.
- Reuse: `ui/NumRange`, `e2e/fixtures/paintProbe.ts` `pixelsAt`.
- Tests: e2e only (kit has no unit tests) for happy (dash box 8.7 / 10.15 ±0.3, text widths ±0.5, paint on one dash), empty (plain List row / Menu item unchanged, no `.pk-nd`) and interact (open `Pages 60–61`, rows carry the dash); `ui-review` at implementation.
