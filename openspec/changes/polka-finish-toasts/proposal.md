## Proposal

Roadmap: `docs/roadmap/P5/polka-finish-toasts.md` (scope / Done when / Browser; Spec rd-prod-w6 §8 P42b).

### Scope out

- `Bar.tsx`, `state/toasts.ts`, `finishRuns.ts`, the old stores and pills: called, not edited.

### Delta / Risk

- UI: e2e covers empty (`Finish`, no toast), happy (held run → number + tooltip; done hidden → tick toast,
  `Show` → card in view with focus) and interact (8 s clock; opening takes the toasts). No new scrollport.
