## Proposal

Roadmap: `docs/roadmap/P5/polka-frames-select-move.md` (scope / Done when / Browser SoT).

### Scope out

- Sizing, turning (P23b); Alt copies, drawing, lock / delete / clipboard keys (P23c).
- Equal gaps down a column: caught, not drawn (the kit's `GapMeasure` measures across only).

### Delta / Risk

- `DesignHost.tsx`: a few wiring lines (design Decision 1), the item's one named exception.
- R5, measured on the 20-page test book (`e2e/polka-design-select.spec.ts` "R5"; three local runs at load ~40): a
  held move costs a median 1.6–3.1 ms, p90 5.6–12.9 ms a pointer move, under 16.7 ms: no fallback.
