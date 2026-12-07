# rd-masters-item-edit

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-item-edit
Status: done

## Scope

Redesign program stage `rd-masters`, item M11 (Owner 2026-12-05; after M9 #917, M10 #923, D16 `TextFrame`, D17 `TextSection`, D3 and D24 `Handles`): a master's text edited on its own master, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-masters` 4.4 (`10c`) and `rd-masters-1` (`10e`, `53`) and the Designer specs `rd-masters` (§3 `TextSection` `parts`, §4.4, §5 ME04, ME06–ME08, §6 M11, §7 M11) and `rd-masters-1` (§5, §6: the stand-in of a side under 30 px is dropped, `handleSet` gives the handles; new ME10). Owner decisions D8 (no interface size), D9 and D10 (D10.11: ordinary behaviour is decided here). A master's items on a spread, their menu and the override are M12–M14; `design/DesignSurface/**`, `design/demo/**` and `frame/**` are read only.

- [ ] A master's texts are text frames on its own master: A's two running heads (the book's title as a live part, at the Studio's place), B's `Chapter title`, and texts drawn there; selected with the 2 px line and `Handles` (`sides` at Fit and 160 %, `line` at 260 %), moved, sized and nudged as on a spread, typed in (Enter, a double click, Esc ends it), drawn with the Text tool (a click or a drag)
- [ ] The text's panel: header `Text`, `Master A, left page`; `TextSection` with the new optional `parts` (`Insert` offers `Title` and `Spread`, no `From photo`); `Frame` with `layer 1 of 2`; the `Spread` part reads the pages of the first spread that takes the master (`3–4` on A, `1–2` on B and on a master not used yet)
- [ ] What is typed on a master shows at once in its picture in the Masters row; the `#` chips take no pointer and no hover line, a click on one selects nothing
- [ ] The scenarios ME04 `Item selected` (160 %), ME06 `Chapter title typed in`, ME07 `A text drawn on a master`, ME08 `Item selected at Fit`, ME10 `Item selected at 260 %`
- [ ] `e2e/kit-next-masters-item-edit.spec.ts`
- **Browser check:** `/uikit/next/#/full/parent-spreads?scenario=Item%20selected%20at%20Fit` at 1440 × 900: the left running head selected with four handles outside its line, the panel `Text`, `Master A, left page`, `Insert` `Title` `Spread`, `layer 1 of 2`; a click on a `#` chip lets go and selects nothing; `T` and a drag on the paper draw a text frame, typing fills it
- **Done when:** `e2e/kit-next-masters-item-edit.spec.ts` green at 1440 × 900 (±0.5 px): every M11 check line as rd-masters-1 changes it and ME04, ME06, ME07, ME08, ME10, the handles and the inert chips checked by paint; every `kit-next-masters-*`, `kit-next-design-*`, `kit-next-pages` and `kit-next-index` spec green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
