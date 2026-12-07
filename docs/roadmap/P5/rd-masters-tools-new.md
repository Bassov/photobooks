# rd-masters-tools-new

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-tools-new
Status: done

## Scope

Redesign program stage `rd-masters`, item M10 (Owner 2026-12-05; after M9 #917, M2, D7 the Frame tool): the tool that is off on a master and a master just made, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-masters` 4.4 (`10b`, `10d`) and the Designer spec `rd-masters` (§3 tool that is off, `MasterInspector` name picked; §4.1 `New master`, §4.4; §5 ME03, ME05; §6 M10; §7 M10). Owner decisions D8 (no interface size), D9 and D10 (D10.11: ordinary behaviour is decided here). `design/**`, `frame/**`, `ui/**` and `book/**` are read only; a master's texts are M11, its items on a spread M13.

- [x] The Frame tool off on a master: in its place in the bar, the icon at 28 %, `aria-disabled`, still a Tab stop; `F` does nothing and says nothing; the plain tooltip `Photo frames come from layouts` 212 × 28, centred on the tool, 16 px above it, after 300 ms under the pointer and at once with keyboard focus
- [x] `New master` in the row makes master C (`Untitled`, the default master's grid and page-number switch, no text, no guides) and opens it at once: band `Editing master C` `No spread uses it yet`, header `Master C`, `Untitled, not used yet`, the name picked in the Name field (the text on ink 16 %), typing replaces it; `Done` shows C third in the row with `not used yet`
- [x] The scenarios ME03 `Frame tool under the pointer` and ME05 `New master`
- [x] `e2e/kit-next-masters-tools-new.spec.ts`
- **Browser check:** `/uikit/next/#/full/parent-spreads?scenario=Frame%20tool%20under%20the%20pointer` at 1440 × 900: the Frame icon faint, the tooltip `Photo frames come from layouts` above it; `F` leaves Select on; `New master` in the whole book opens master C with `Untitled` picked; typing `Travel` and `Done` shows C third with `not used yet`
- **Done when:** `e2e/kit-next-masters-tools-new.spec.ts` green at 1440 × 900 (±0.5 px): every M10 check line of ME03 and ME05, the off Frame icon and the picked name checked by paint; every `kit-next-masters-*`, `kit-next-pages`, `kit-next-index` and `kit-next-design-*` spec green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
