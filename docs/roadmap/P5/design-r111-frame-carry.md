# design-r111-frame-carry

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r111-frame-carry
Status: done

## Scope

- [x] **M323** (Designer parity rd-prod-w2 p3): Arrange, a press on a photo that is not picked, dragged out of its frame. The carry lasts until the release, as in the kit's `layouts-shuffle` "Hero + grid". The line reads `Drop on another photo to swap them, or on the tray to take it out` (399 × 28 at 520.5, 68 at 1440 × 900) for the whole carry. `pk-carried` 172 × 132 follows the pointer. A release over the tray takes the photo out (`90 → 89 placed`); a release over another photo swaps them. Today the carry ends ~90 ms after it starts, with the button still down: `img.spread-frame-image` is natively draggable, so the browser's `dragstart` fires `pointercancel`. Fix: frame images are not draggable (`src/render/SpreadView.tsx`). The carry line takes the kit's `FROM_FRAME` sentence for a carry that starts in a frame (`spread/useCarry.ts`, `spread/SpreadHost.tsx`).
- [x] **M325**: on release, the M314 crop sentence (`The photo moves inside its frame. Drag a corner to size it`) fades out over 240 ms, as in the kit (opacity ≈0.72 at +60 ms, ≈0.10 at +200 ms) and as prod's own carry line does. Today it vanishes at once (`spread/ArrangeStatus.tsx`).
- **Callers of frame images with pointer gestures:** listed in the PR body (fixed or left out, each with a reason).
- **Done when:** M323 and M325 hold in e2e at 1440 × 900 with the kit values (±2 px, opacity ±0.1). typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green.
- **Browser check:** e2e `polka-crop-place` "M323 …" and "M325 …".

## Done

- `SpreadView` draws its frame images (the image and the crop ghost) with `draggable={false}`. A press on a photo no longer starts the browser's image drag, whose `dragstart` cancelled the pointer. A draggable frame body above still drags. Every frame image comes from this one element, so the fix also reaches Design, masters, the whole book's thumbs and the legacy editor. A carry that starts in a frame now says the kit's `FROM_FRAME`, and keeps it while the line fades (`useCarrySentence` in `spread/useCarry.ts`). `ArrangeStatus` fades the `MOVING` line out over `OUT_MS` (240 ms) through the kit's `is-out`; with reduced motion it goes at once.
- e2e `polka-crop-place`: M323 uses a real mouse. The carry is held about 800 ms with the button down. It checks the hand (172 wide) following the pointer, and `FROM_FRAME` painted at 399 × 28 at 520.5, 68 (±2). A release swaps the two photos; a release on the tray leaves one fewer placed. M325 samples the line's opacity every frame after the release: about 0.72 at +60 ms, about 0.10 at +200 ms (±0.1), only ever falling, gone by +500. Stryker diff: 91 %. The 3 survivors in `ArrangeStatus` are equivalent: a missing timer clear, or the line id going down, leads to the same keyed line.
