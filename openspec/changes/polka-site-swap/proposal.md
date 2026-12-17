## Proposal

Roadmap: `docs/roadmap/P5/polka-site-swap.md` (rd-prod-w8 §8 P49b, Musts X1–X6).

### Scope out

- Removing the old viewer's modules and specs (`SiteApp`, GL bookcase, `site-final`, …): P49c.
- `src/site/export/**` API, `src/publish/**`, `src/editor/{export,publish}/**` (R4).

### Delta / Risk

- `site.html` loads `src/shelf/main.ts`; `shelf.html` removed. Observables: `?books=0` (empty), exported home (happy), Enter / → / `+` in the reader.
- Security: no new network, worker, blob or CSP surface; export/publish code unchanged; relative CSS URLs stay same-origin; X6 `csp-connect` unedited.
