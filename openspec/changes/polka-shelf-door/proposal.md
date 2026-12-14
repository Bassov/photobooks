## Proposal

Roadmap: `docs/roadmap/P5/polka-shelf-door.md` (scope / Done when / Browser / Perf SoT). Designer Spec rd-prod-w8 §2 R1–R2, §3 KH0.

### Scope out

- `uikit/**`: no seam, no import fix (KH1–KH4). `map`, `reader`, `reading`, `shelf`, `row`, `zoom` stay out of the door until their closure is clean.
- Any `src/shelf` file beyond the door (P46a+); `kitShelf.ts` lines (KH4).

### Delta / Risk

- No rendered change; tooling only (check script, depcruise, knip). No spec delta: `src/shelf` has no behaviour yet.
