# rd-design-several

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-several
Status: done

## Scope

Redesign program stage `rd-design`, item D8 (after D4, D6): several frames in Design, kit only, new tree `uikit/next/`
only. Design: the Studio hand-offs `rd-design` 4.3 (`08`, `08b`, `08c`), `rd-masters-1` and the Designer specs
`rd-design` (3 rows `Marquee`, `GroupBox`; 4.3; 5 FH09–FH11; 6 D8; 7 D8), `rd-design-1` (6: no turn place out of the
group box's corner) and `rd-masters-1` (4.1 the set held while sized, 4.4 the group's box, 5 FH20, 6 D8, 7 D8). Owner
decisions D8 (no interface size), D9, D10.11. Not here: Align, Distribute, Order and Lock of several frames (D13), the
frame menu (D14), the page's notes (`pages/rd-design.ts`).

- [ ] `Marquee`: a drag from the paper outside every frame or from the table, ink 6 % wash, 1 px ink inside its edge;
      every frame it shares 1 px with is selected at once (Shift adds to the selection, never takes out); Esc gives back
      the selection there was
- [ ] The inspector's header counts the selection while the marquee runs: `2 frames`, `2 photos`
- [ ] `GroupBox`: after release, with several frames selected, 1 px ink around the frames that can move, `Handles` with
      the box's own width and height (the set held during a sizing drag); sizing the group scales place and size of each
      frame that can move; each picked frame keeps its 2 px line without handles
- [ ] A locked frame of the selection keeps its place in a group drag and the status line says `The locked frame stays
where it is`; no turn place (`data-turn`) out of the group box's corner
- [ ] Scenarios FH09 `Marquee`, FH10 `Three frames`, FH11 `Three frames, one locked` (`09-several.ts`) and FH20 `Small
group` (`20-small-group.ts`)
- **Browser check:** `/uikit/next/#/full/frame-selection-handles?scenario=Three frames` at 1440 × 900: the group's box
  524.2 × 159.3 at 230.6, 425.7 with eight handles; drag from the table across two photos: the wash, both take the 2 px
  line and the inspector reads `2 frames`; Esc gives back the three. `Small group`: 54.69 × 22.63, four handles.
- **Done when:** new `e2e/kit-next-design-several.spec.ts` green at 1440 × 900 for every D8 check line of the three
  specs, FH09–FH11 and FH20 (≤ 0.5 px; the marquee's wash checked by paint once); existing
  `e2e/kit-next-design-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
