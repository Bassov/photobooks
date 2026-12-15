## Proposal

Roadmap: `docs/roadmap/P5/polka-masters-door.md` (scope / Done when SoT; Designer Spec `rd-prod-w4` §3 KM0).

### Scope out

- No `uikit/**` edit, no kit e2e edit, no pixel change; nothing imports the door yet.
- `MasterInspector`, `MasterTextPanel`, `MasterSurface/insets` (KM3 is live on them); `MasterSurface`, `TakingSurface`
  (not closed, not needed).
- Other doors' blocks in `check-polka-tree.mjs` (#1234, #1239 edit them).

### Delta / Risk

- Tooling only (`skip_specs`): a candidate part whose closure fails T6 or the app's strict tsc is held back and named
  in the PR body, not fixed in the kit.
