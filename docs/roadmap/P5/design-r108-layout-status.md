# design-r108-layout-status

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r108-layout-status
Status: done

## Scope

- [x] **M319** (Designer parity rd-prod-w3 p3): in Design with nothing picked, `Shift ]` / `Shift [` step the open spread's layout and the table's status line (`.pk-table-status`, the kit's `StatusLine`, Design's one `DesignStatus`) reads `Layout N of M, <name>` (the name in `<b>`; kit "A layout by key" `Layout 2 of 5, Hero + grid`, 173 × 28 at y 68 at 1440 × 900), as the kit's `useLayoutKeys`: the next press replaces it, it fades after 2.5 s (240 ms out), Design's lasting sentences (choosing a photo, crop) stand before it. Arrange keeps its own behaviour (no line).
- **Browser check:** `e2e/polka-design-photos.spec.ts` P3 extended: the sentence's text, 28-high box at y 68 centred on the table, painted on top, after `Shift ]` and `Shift [`.

## Done when

At 1440 × 900 M319 holds in e2e; typecheck, deps, knip, lint, stryker ≥ 85 on touched files and `pnpm test:e2e:changed:quiet` green.

Hard nos (lane boundaries): no edits to `tray/**`, `making/**`, `frame/**`, `design/grid/**`, `masters/**`, `uikit/**`, `.github/**`, rule files, `docs/agent-*.md`.

## Done note

`installLayoutCycleKeys(steps, onStep?)` tells the spread of each press that applied a layout; `useLayoutsBar` passes it through, and Design's `usePlace` hands it `sayLayout` (`design/photo/layoutNote.ts`), so Arrange says nothing as before. The note (`Layout N of M, <name>` from `layoutCycleOf`, a new line per press) stands 2.5 s, fades 240 ms (`is-out`; gone at once with reduced motion) and goes with the open spread; `DesignStatus` shows it only when no lasting sentence (choosing, crop) stands, as the kit's `pick ?? crop ?? … ?? lay`. "Of M" counts prod's cycle set for the spread's frames, which may differ from the kit's fitting list on another book.
