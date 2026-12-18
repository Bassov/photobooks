## Proposal

Roadmap: `docs/roadmap/P5/design-r112-design-single-page.md` (scope / Done when / Browser SoT).

### Scope out

- Rulers stay the pair's (kit `Rulers` has no origin offset; `uikit/` limited to the name line).
- Arrange, camera and Fit: unchanged.

### Delta / Risk

- Guides move to the page's box; a pair is unchanged. e2e locks page box, frame == handles, carry; empty: a press on the page's empty side picks nothing. No page-level scroll change.
