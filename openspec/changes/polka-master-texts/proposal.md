## Proposal

Roadmap: `docs/roadmap/P5/polka-master-texts.md` (SoT). UI ref: kit `#/full/parent-spreads`.

### Scope out

- A master's photo frames (P32a), changed items on spreads (P33a–c), `{page}` on a master (P30c).
- `src/editor/**`, `DesignHost.tsx`, `paper/**`, `uikit/**`.

### Delta / Risk

- Risk: host lookups through `editableSpread`; book spreads must behave as before (their tests stay).
- e2e locks: nothing picked → master panel; a Text click → 60 × 14 mm typed in; picked → `Text` / `Master A, left page`; a drag → master A's spreads follow.
