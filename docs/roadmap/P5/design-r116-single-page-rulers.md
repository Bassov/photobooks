# design-r116-single-page-rulers

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r116-single-page-rulers
Status: done

## Scope

- [x] **M333** (Designer parity rd-prod-w6 p5): with Rulers on, on the single first page in Design the top ruler counts millimetres from the page's left edge, not from the empty left half of the pair. At 1440 × 900 page 1 stands at 581.88–1053.88; the nought's tick stands at 581.88 ±0.5 px and the figures 0, 50, 100 at 581.9, 741.3, 900.8 (figure 50 at +159.4 ±1 px); the spine's mark stays at 581.89. The single last page and pairs keep the nought on their left edge (the pair's left edge). Kit first: the kit's `Rulers` takes the nought's offset by a prop (default 0; the kit demo shows a single first page case); prod passes one page's width for the single first page. Every caller of `Rulers` is listed in the PR body as fixed or left out with a reason. Designer decision (p4, keep): rulers go by the page's box.
- **Browser check:** e2e in the existing rulers Design spec: single first page → nought tick at the page's left ±0.5 px, figure 50 at +159.4 ±1 px; the last page and a pair unchanged.

## Done when

M333 holds in e2e at 1440 × 900; page 12 and pairs keep the nought at their left edge. typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm uikit:build && pnpm uikit:qa:quick`, `pnpm test:e2e:changed:quiet` green.

## Hard nos

No edits to `src/polka/editor/slots/Design.tsx`, `masters/**`, `src/polka/editor/design/designView.ts`, `DesignHost.tsx` (unless needed for the offset, said in the PR), `src/polka/cover/**`, `src/render/**`, `src/editor/photoBoxPaint.ts`, `spread/**`, `layouts/**`, `uikit/src/start/**`, `uikit/scripts/qa.mjs`, `uikit/src/kit/pages.json`, `eslint.config.js`, `scripts/**`, `.github/**`, `quality/**`, `.claude/**`.
