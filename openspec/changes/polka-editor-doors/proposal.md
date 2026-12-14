## Proposal

Roadmap: `docs/roadmap/P5/polka-editor-doors.md` (scope / Done when; `[prep]` K0 of `rd-prod-w2` spec §3).

### Scope out

- Closing any kit part (K1–K6 edit `uikit/**`); no `uikit/**` file changes here.
- Importing the doors from a screen (P09a+); no UI, no pixel change.

### Delta / Risk

- Tooling only: two re-export doors plus a stricter tree check (T6) and their depcruise / knip lines. No
  behaviour spec changes (`skip_specs`). Risk: a part listed as closed in §1 is not; T6 then names it and the line
  is dropped.
