## Proposal

Roadmap: `docs/roadmap/P5/polka-site-tree.md` (SoT; spec `rd-prod-w8` §8 P49a).

### Scope out

- Rendering icon links and new preloads in a head (P47b); the viewer swap (P49b).
- `src/editor/export/**`, `src/publish/**`, `site.html`, `vite.config.ts`.

### Delta / Risk

- Today's site no longer preloads Site Inter Display Latin (its files still copy) until P49b.
- Security: `madeWith` is a normalized http(s) non-localhost `URL.origin` only (no userinfo, path, query); fonts and icons are static bundle files; no new script, blob or CSP surface.
