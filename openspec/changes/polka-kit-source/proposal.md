## Proposal

Roadmap: `docs/roadmap/P5/polka-kit-source.md` (SoT; Spec `rd-prod-w0` §3).

### Scope out

- Mount, `?ui=polka` switch, size hold: `polka-ui-switch`.
- Kit look or render changes; kit trees outside `uikit/src/ui/`.

### Delta / Risk

- Kit `ui/` must now pass the product's `exactOptionalPropertyTypes`.
- Bundle assert narrows to "no kit pages" on purpose: the door admits kit components.
