## Proposal

Roadmap: `docs/roadmap/P5/polka-kit-site-address.md` (scope / Done when / Browser / Perf SoT).

### Scope out

- `noScriptMarkup`, `NO_SCRIPT_BOOK`, `labelFacts`, moving `NO_BOOKS` (KH5–KH7, `rd-prod-w8-1` §2.5).
- `SiteMount.tsx`, the product's site (`src/shelf/**` beyond the door line; P46c, P47b).

### Delta / Risk

- `[prep]`: no pixel change. The no-script page keeps an empty owner (the demo's script wrote it), so
  `mountShelf` passes `{ name: "", line: "" }` there; inline snapshots recorded before the refactor pin it.
- Gate config: one `SHELF_MODULES` line (`shelf/site/page`) in `scripts/check-polka-tree.mjs` for the door line.
