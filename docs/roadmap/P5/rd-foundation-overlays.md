# rd-foundation-overlays

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-overlays
Status: done

## Scope

Redesign program stage `rd-foundation`, item F8 (Owner 2026-12-05): the overlays of the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-foundation` and `rd-foundation-1`, the Designer specs `rd-foundation` (sections 3, 4, 5, 7) and `rd-foundation-1` (the F8 lines: section 3, section 5). Owner decisions D8 (no interface size), D9 (no Cyrillic in the new typefaces) and D10 (a tall dialog and a long menu scroll inside).

- [x] Components `Menu`, `MenuHeading`, `MenuItem` (`mark`, `keys`, `checked`, `tickBox`, a link with `href` and a tick), `MenuRule` (and `MenuSection`, `MenuTrigger`), `Popover` (`info`), `Dialog` (`tone` plain or loss: `role="alertdialog"`; focus to the first field else Cancel; Tab trapped; Esc and Cancel close; focus returns to the opener; no ×), each in `uikit/next/src/ui/<Name>/` with the `pk-` prefix and React Aria for behaviour; the F2 Tooltip used unchanged
- [x] What floats (rd-foundation-1 section 3): a menu and a popover open under their trigger 4 px away, never past the window less 8 px, scroll inside with their padding kept and the thin scroll bar, the ticked row in view on opening and the row in focus kept in view; a dialog stays 16 px clear of the window, its title and buttons stay and the middle part scrolls, with a hairline at an edge only while content lies beyond it, focusable only while it scrolls
- [x] Cards, one file each: Menus (12), Popover and tooltip (3), Dialogs (9), standing on the page (not portalled), states forced by `data-force`; under each the same overlays open for real
- [x] `e2e/kit-next-overlays.spec.ts`: computed values of every menu row form, the heading, the rule, keys, tick, marks, tick boxes, the popover and the dialog equal the spec; menu arrows, Home / End, type-ahead, Esc with focus return; dialog focus rules; a 40-row menu in a 1024 × 400 window and a long dialog in a 520 × 300 window; the cards' spans, one column at 1024, no sideways scroll at 1440 × 900, 1280 × 800, 1024 × 768; every specimen painted where it stands. `e2e/kit-next-buttons.spec.ts` pins its own four cards only
- **Browser check:** `/uikit/next/#/components/menus` at 1440 and 1024: the three cards, a menu opened from its button (arrows, Esc), the popover from "352 ppi", the three dialogs; the long dialog at 520 × 300
- **Done when:** `e2e/kit-next-overlays.spec.ts`, `e2e/kit-next-tree.spec.ts` and `e2e/kit-next-buttons.spec.ts` green, `pnpm uikit:build && pnpm uikit:qa:quick` green, `uikit/src/**` and `uikit/scripts/qa.mjs` untouched, no Tailwind / cva / lucide in the new tree
