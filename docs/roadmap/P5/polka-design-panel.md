# polka-design-panel

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-design-panel
Status: done

## Scope

P22b of Designer Spec `rd-prod-w3` §4, §6 (Musts S1–S9) with `rd-prod-w4` "For the orchestrator" item 3
(`DesignHost` / `PanelHost` props). UI ref: kit `inspector` "Hidden with I", "A short window";
`design-cover-narrow` "1024 wide", "880 wide". D8: no interface size, no 125/150 % checks. D10.6: `hand` is never
set; pan is Space or `H` held.

- [x] `src/polka/editor/design/PanelHost.tsx` (+ test): the kit `Inspector`, 300 wide, right of the table; `I`
      hides and shows it at once (not while a field or a text frame takes keys); held for the session; props
      `spreadId`, `panelRest`, `headerOf`.
- [x] `src/polka/editor/design/panelModel.ts` (+ test): `inspectorView` → which panel (frame, several, text,
      spread) and the header words by the kit's `InspectorHeader` rules.
- [x] The six panel stand-ins `design/panel/slots/{Frame,Caption,Several,Text,Spread}.tsx` (the header only) and
      `Photo.tsx` (nothing).
- [x] `design/DesignHost.tsx` mounts `PanelHost` (P22a's props kept).
- [x] `e2e/polka-design-panel.spec.ts`: S1–S9 at 1440 × 900; S7 at 1024 and 880 wide; rects / computed type
      within 0.5 px of the kit's still; paint checks for the visible Musts.
- **Browser check:** `?ui=polka&testLibrary`, open a spread, click `Design`: the panel on the right reads
  `Spread`; pick a frame: it reads the frame's header; press `I`: the panel goes and the table takes the room;
  press `I` again: it comes back; shrink the window to 880 wide: the panel stays 300, no sideways scroll.

## Done when

`pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, unit tests green, stryker ≥ 85 on own files;
`e2e/polka-design-panel.spec.ts` covers S1–S9 and passes; `e2e/polka-design-surface.spec.ts` still green;
`pnpm test:e2e:changed:quiet` green; the PR body lists each Must with its test and any kit/door gap left out.

## Done

Door gap: `kitDesign.ts` has no `design/Inspector/Inspector` line (needs a `DESIGN_MODULES` entry in
`scripts/check-polka-tree.mjs` and a kit fix: app tsc `Inspector.tsx:100` `isDisabled` under
`exactOptionalPropertyTypes`). `PanelHost` draws the kit's `.pk-insp` markup and `PanelHost.css` copies its six
rules until that line opens. S8: the kit tabs table, bar, panel (the Spec reads "bar, table, panel"); the product
follows the kit.
