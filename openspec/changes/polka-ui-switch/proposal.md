## Proposal

Roadmap: `docs/roadmap/P5/polka-ui-switch.md` (scope / Done when / Browser / Perf SoT).

### Scope out

- Real new screens: every surface shows the `NotRebuilt` stand-in.
- Removing the interface-size setting (P51); `budget.json`.

### Delta / Risk

- UI observables locked in `e2e/polka-ui-switch.spec.ts`: empty `/` = old tree; `/?ui=polka` = centred stand-in; Tab + Enter on its link opens `ui=old`. No scrollport.
- The extra import step may move a Lighthouse number: reported, not budget-raised.
