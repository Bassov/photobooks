## Proposal

Roadmap: `docs/roadmap/P5/rd-cover-cell-note.md` (SoT). Design: `rd-cover-3` §3.2, 4.10.2–3, C22.

### Scope out

- `uikit/src/**`, `src/**`, kit `Tooltip` changes, interface size (D8), B21, the photo's notes.

### Delta / Risk

- e2e: empty (CV18 no tooltip), happy (CV49, CV50), interact (250/350 ms, Tab, Esc, Enter).
- React Aria's `Tooltip` outside a `TooltipTrigger` crashes (Spec §8): a held `TooltipTrigger` wraps it.
