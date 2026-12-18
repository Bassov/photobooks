## Proposal

Roadmap: `docs/roadmap/P5/design-r113-changed-panel.md` (scope / Done when / Browser SoT); UI ref: kit `#/full/master-items` "Changed on this spread", "New master".

### Scope out

- The legacy editor's `New master` (`src/editor/MastersPanel.tsx`) and `ensureDefaultParent` (a book's first master): not the polka row's button.
- A mixed selection (a copy plus own frames) keeps today's panel.

### Delta / Risk

- UI: happy = a picked copy shows `Text` / `Page N, changed from master A`, sections Text 267 and Frame 185 (X, Y, W, H, Angle, Lock), links `Reset to master` and `Hide on this spread`; interact = Hide removes the copy, Ctrl Z brings it back; empty = nothing picked → the Spread panel. Panel scrolls only inside `.pk-insp-body`, no page scroll.
- `newMaster` dispatches two ops under one history key: one Undo removes the master and its numbers.
