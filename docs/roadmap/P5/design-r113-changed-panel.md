# design-r113-changed-panel

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item design-r113-changed-panel
Status: done

## Scope

- [x] **M327** (Designer parity rd-prod-w4 p2): after `Override on this spread` on a master item, a click on the copy shows the item's own panel as the kit `master-items` "Changed on this spread" draws it: title `Text`, sub `Page N, changed from master A`, sections Text 267 | Frame 185 at 1440 × 900 (±1 px), links `Reset to master` and `Hide on this spread` (prod showed `Spread` with Master | Grid | Background).
- [x] **M330** (Designer decision): `New master` starts with page numbers on (`Show on this master` on, `In the outer corners, as 1, 2, 3`), in the same step as the master (one Undo removes both).
- **Browser check:** `e2e/polka-master-items.spec.ts` M327 (title, sub, section sizes, both links painted, Hide then Ctrl Z); `e2e/polka-master-edit.spec.ts` M330 (switch on, note, chips, one Ctrl Z).

## Done when

M327 and M330 hold in e2e at 1440 × 900; M317/M318 numbers unchanged. typecheck, deps, knip, lint, stryker ≥ 85 on touched files, `pnpm test:e2e:changed:quiet` green.

Hard nos (lane boundaries): `src/polka/editor/design/DesignHost.tsx`, `uikit/**`, `src/polka/editor/masters/edit/MasterEditHost.tsx` and the master page's ruler/table label code, `cover/**`, `tray/**`, `spread/**`, `src/render/**`, `src/editor/photoBoxPaint.ts`, `e2e/print-*`, `src/**/print/**`, `eslint.config.js`, `.claude/**`, `quality/**`, `.github/**`.

## Done note

`panelOf` returns a new kind `changed` for one picked copy (`pickedCopy`, found in `spread.parentOverrides.frames`). The editor's `inspectorView` reads only the spread's own frames, which is why prod fell back to `Spread`. `PanelHost` draws `masters/items/ChangedPanel` for that kind. It holds wave 3's `TextPanel`, with the two links portalled into the section body as the kit does them. The links reuse the item menu's `resetItem` / `hideItem`. Then comes a Frame section with only X, Y, W, H, Angle and Lock. `changed.css` copies the kit rule that hides `From photo`. The kit's own `ChangedPanel` is still held back from the Masters door. `newMaster` dispatches `addParent` (with its id), then `setParentPageNumbers` at `bookPageNumberPosition`, both under one history key, so they are one Undo. Paths left out: the legacy `src/editor/MastersPanel.tsx` New master and `ensureDefaultParent`, because neither is the polka row's button.
