## Proposal

Roadmap: `docs/roadmap/P5/design-r113-changed-panel.md`; UI ref: kit `#/full/master-items`.

### Scope out

- Legacy `src/editor/MastersPanel.tsx` New master; `ensureDefaultParent`.
- A copy picked with own frames keeps today's panel.

### Delta / Risk

- e2e: empty (nothing picked → Spread), happy (copy → its panel, both links), interact (Hide, Ctrl Z restores).
- `newMaster`: two ops, one history key, one Undo.
