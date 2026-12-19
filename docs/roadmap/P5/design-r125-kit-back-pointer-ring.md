# design-r125-kit-back-pointer-ring

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r125-kit-back-pointer-ring
Status: done

Round 125 (Designer parity rd-prod-w7 p5 NOT PASS, M344): after a pointer press on Settings' Back (`‹ Back to the
book`, `‹ Books`) the kit demo paints the focus ring on the opener's "…"; prod focuses it without a ring. The kit's
own rule (a ring only after the keyboard, M298) agrees with prod. Kit only.

## Scope

- [ ] Kit demo (`#/full/demo`, 1440 × 900): `focusMore` in `uikit/src/demo/Product.tsx` no longer forces the
      keyboard modality, so after a pointer Back the "…" holds the focus with no ring; after Esc or keyboard Enter
      on Back the ring stays.
- [ ] e2e `e2e/kit-settings-esc.spec.ts`: pointer Back from both openers (book top bar, Start) → "…" focused, no
      `data-focus-visible`, ring paint < 30; Esc and Enter on Back → ring paint > 120.
- **Browser check:** `#/full/demo` at 1440 × 900, book "…" › Settings › click `‹ Back to the book`: "…" focused,
  no ring; again with Esc: ringed.

## Done when

M344 holds in the kit e2e at 1440 × 900 (4 of 4 cases); M342 (Esc closes, Esc in a field/list keeps Settings)
unchanged; `uikit:build`, `uikit:qa:quick`, typecheck, lint, knip green; `pnpm test:e2e:changed:quiet` green.

## Hard nos

No `src/**` edits (prod is right), `uikit/scripts/qa.mjs`, `uikit/src/kit/pages.json`, `uikit/src/features/pages.tsx`.
