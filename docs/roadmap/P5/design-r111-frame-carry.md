# design-r111-frame-carry

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r111-frame-carry
Status: done

## Scope

- [ ] **M323** (Designer parity rd-prod-w2 p3): Arrange, a press on a photo that is not picked, dragged out of its frame. The carry lasts until the release, as in the kit's `layouts-shuffle` "Hero + grid". The line reads `Drop on another photo to swap them, or on the tray to take it out` (399 × 28 at 520.5, 68 at 1440 × 900) for the whole carry. `pk-carried` 172 × 132 follows the pointer. A release over the tray takes the photo out (`90 → 89 placed`); a release over another photo swaps them. Today the carry ends ~90 ms after it starts, with the button still down: `img.spread-frame-image` is natively draggable, so the browser's `dragstart` fires `pointercancel`. Fix: frame images are not draggable (`src/render/SpreadView.tsx`). The carry line takes the kit's `FROM_FRAME` sentence for a carry that starts in a frame (`spread/useCarry.ts`, `spread/SpreadHost.tsx`).
- [ ] **M325**: on release, the M314 crop sentence (`The photo moves inside its frame. Drag a corner to size it`) fades out over 240 ms, as in the kit (opacity ≈0.72 at +60 ms, ≈0.10 at +200 ms) and as prod's own carry line does. Today it vanishes at once (`spread/ArrangeStatus.tsx`).
- **Callers of frame images with pointer gestures:** listed in the PR body (fixed or left out, each with a reason).
- **Done when:** M323 and M325 hold in e2e at 1440 × 900 with the kit values (±2 px, opacity ±0.1). typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green.
- **Browser check:** e2e `polka-crop-place` "M323 …" and "M325 …".
