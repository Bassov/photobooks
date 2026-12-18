# design-r96-spread-fit

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r96-spread-fit
Status: done

## Scope

- [x] M285 (Designer parity rd-prod-w3 p1): Design at Fit stands the spread where the kit's Design does: the kit's
      `DESIGN_INSETS` (20 / 42 / 94 / 42; `RULER_INSETS` with the rulers on) in place of the old camera's
      56 / 40 / 48 / 40, so at 1440 × 900 the spread is 1056 × 396 at 42, 223 (1024 × 768, 880 × 768, panel hidden,
      photos shown follow the same rule). The master's page keeps its own `MASTER_INSETS`; Arrange's spread is out
      (the kit's Arrange spread is a still table with its own `SPREAD_INSETS`).
- **Browser check:** e2e `polka-design-fit.spec.ts` pins the five states within 0.5 px of the kit's numbers.

## Done

`designInsets(rulers)` in `src/polka/editor/frame/place.ts` is Design's default room in `DesignHost`; pins moved by the
new Fit updated in the panel, menu, size-turn and guides specs.
