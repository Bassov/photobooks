## Proposal

Roadmap: `docs/roadmap/P5/polka-text-panel.md`. UI ref: kit `text-frames`, Spec `rd-prod-w3` §10 P27d (X7).

### Scope out

- The `From photo` row's hover line (`SelectLayer`'s state, P23a's file): no-op, follow-up.
- Live text on a spread with no photo frame (core `setTextLive` needs an anchor): a part puts nothing in.

### Delta / Risk

- e2e: empty (placeholder, no `From photo`), happy (chips in field, plain words on page, `Spread` `7–8`), interact
  (Insert, `From photo`, one Ctrl Z); no page scroll.
