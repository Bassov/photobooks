## Proposal

Roadmap: `docs/roadmap/P5/polka-site-address.md` (scope / Done when SoT); `rd-prod-w8` §7 P48b; kit `site-lightbox`.

### Scope out

- `uikit/**`, `src/site/**`, `mountSite.ts`, old site specs.
- A book page's shelf holds that book only (catalog there: P49).
- Sample books (`#<slug>`) have no page: no address.

### Delta / Risk

- UI: e2e locks empty (no full screen), happy (open, turn, reload), Back/Forward, Copy link, Esc order.
- Security: page data reaches `history` only via `pageHref`; popstate state is matched to shelf hrefs.
