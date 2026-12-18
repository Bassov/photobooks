# design-r106-arrange-crop-status

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r106-arrange-crop-status
Status: done

## Scope

- [ ] **M314** (Designer parity rd-prod-w2 p2): in Arrange, while a picked photo is moved inside its frame (a drag on the photo, or a corner held and dragged), the table's status line (`.pk-table-status`, the kit's `StatusLine`) reads `The photo moves inside its frame. Drag a corner to size it` (kit 357 × 28 at 541.5, 68 at 1440 × 900), painted; it leaves when the pointer is let go. The sentence is Design's `MOVING` (#1358), shared, not copied; every crop surface (Arrange `CropHost`, Design crop) shows it once.
- **Browser check:** `e2e/polka-crop-place.spec.ts` extended: the line's text, box ±1 px and paint during an Arrange drag and with a corner held, gone after.

## Done when

At 1440 × 900 M314 holds; typecheck, deps, knip, lint, stryker ≥ 85 on touched files and `pnpm test:e2e:changed:quiet` green.

Hard nos (lane boundaries): no edits to `src/polka/editor/making/**`, `src/polka/sample/**`, `src/polka/editor/layouts/**`, `src/polka/cover/**`, `src/polka/editor/spread/SpreadHost.tsx`, `src/polka/editor/spread/arrange.ts`, `uikit/**`, `.github/**`.
