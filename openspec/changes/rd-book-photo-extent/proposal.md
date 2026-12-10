## Proposal

Roadmap: `docs/roadmap/P5/rd-book-photo-extent.md` (scope, observables, Done when); Designer spec `rd-design-3` §3.5.

### Scope out

- Design's Crop (`design/**`): stays as D32 left it.
- `PhotoBar` (`frame/**`): rounded where `PhotoInFrame` hands it the zoom.

### Delta / Risk

- The pale part over a neighbour must not select it: its press box lives inside `.pk-pif`.
