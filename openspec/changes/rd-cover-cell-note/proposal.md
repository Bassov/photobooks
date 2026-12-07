## Proposal

Roadmap: `docs/roadmap/P5/rd-cover-cell-note.md` (scope / Done when / Browser SoT). Design SoT: Designer spec `rd-cover-3` §3.2, 4.10.2, 4.10.3, §6 C22.

### Scope out

- `uikit/src/**`, `src/**`, the kit's `Tooltip` (used as is); interface size (D8).
- The quiet count stepping out (B21), the photo's notes (never shortened, no tooltip).

### Delta / Risk

- UI: e2e locks empty (CV18: no tooltip), happy (CV49 `font`, CV50 tooltip) and interact (pointer 250/350 ms, Tab, Esc, Enter).
- React Aria's `Tooltip` outside a `TooltipTrigger` crashes (Spec §8): a held `TooltipTrigger` wraps it.
