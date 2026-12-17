## Proposal

Roadmap: `docs/roadmap/P5/polka-text-typing.md`; UI ref kit `text-frames`.

### Scope out

- Picks/sizing while typing (P27c), Text panel (P27d).
- No spec delta: Design behaviour lives in Designer Spec `rd-prod-w3`.

### Delta / Risk

- The frame keeps its size; overflowing lines hide by the kit's `hidden` rule with a `+`; no `fitHeightMm` (hand-off rd-design-2: no auto-grow).
- e2e locks empty (new frame stays selected), happy (words, one undo step), interact (caret by click, Esc).
