## Proposal

Roadmap: `docs/roadmap/P5/polka-start-kit.md` (scope / Done when / Browser / Perf SoT); Designer Spec `rd-prod-w1` §3, §10 row P04k.

### Scope out

- Any product screen reading the new door (P04/P05/P06 do); `src/polka/` other than `kitStart.ts` (+ its unit test).
- Any change of look: no element, class, attribute or CSS line of the kit pages changes.

### Delta / Risk

- `NoPhotosScreen` (in `book/`, off limits) passes no `prints`: its three prints, already `display: none` there, are no longer in its DOM; nothing painted changes.
- No spec delta (`skip_specs`): kit props and data flow only, no `src/` capability behaviour.
