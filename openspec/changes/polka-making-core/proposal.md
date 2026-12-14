## Proposal

Roadmap: `docs/roadmap/P5/polka-making-core.md` (scope / Done when). Spec: rd-prod-w2 §11 P17a.

### Scope out

- Making screen, `Skip` button, toast and e2e (P17b).

### Delta / Risk

- `bookStore.ts` gains `applyBookOpWithoutHistory` (no history-free apply exists; `resetBookStore` would drop
  queued patches); `galleryView.ts` exports its collator compare. Outside the brief's file list.
