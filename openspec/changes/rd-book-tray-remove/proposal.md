## Proposal

Roadmap: `docs/roadmap/P5/rd-book-tray-remove.md` (scope / Done when / Browser SoT). Kit only, `uikit/next/`.

### Scope out

- Folder access (B16), the making (B17), the review row's cross (B14 reuses the dialog).
- `BookDemo`, `ui/**`, `src/**`.

### Delta / Risk

- Observables: happy: cross + `Del` tooltip, tiles leave in 240 ms, toast without `Undo`; interact: Del, dialog Cancel / confirm; empty: no cross on a tile not under the pointer.
- Risk: the cross sits in React Aria's tile; its press must not pick or carry the tile.
