## Proposal

Roadmap: `docs/roadmap/P5/design-r98-finish-site-check.md`. Kit: `finish/scenarios/static-export/05-*`, `CheckList`.

### Scope out

- The tray's page-fill low-res rule; a new print shop (Generic 200 / 150 in prod, 150 / 100 in unit tests).

### Delta / Risk

- `skip_specs`: both fixes restore what the kit and rd-prod-w6 specify.
- e2e: empty (card at rest, `Nothing is uploaded.`); happy (`Goes into…` at once, paint probe; ppi rows with page,
  `Show`, tray count equal); interact (`Change folder…` follows).
