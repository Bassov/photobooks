## Proposal

Roadmap: `docs/roadmap/P5/polka-finish-runs.md` (scope / Done when SoT; spec `rd-prod-w6` §4 P42a).

### Scope out

- Any UI (P39a sheet, P42b toasts); the old pills, dialogs, 4 s expiry and `seen` stay as they are.

### Delta / Risk

- `publish` spec: one requirement for the Finish-runs store and the per-book PDF options.
- Security: `window.__photobooksFinish` only in DEV / test-fixtures builds (literal guard, folded out of prod); stored options are validated on read.
