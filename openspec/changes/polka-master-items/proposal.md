## Proposal

Roadmap: `docs/roadmap/P5/polka-master-items.md`. UI ref: kit `master-items`.

### Scope out

- The change list (P33b), a master's guides (P33c), the kit `ItemMenu` door line (held back).
- Typing a copy and its panel (wave 3's `textFrameOf`, `inspectorView`, `headerOf` wire): follow-up.

### Delta / Risk

- e2e locks: empty (no master, no items); happy (dashed line, `A` tag); interact (Override picks the copy,
  Ctrl Shift drag is two undo steps, Hide toasts with `Undo`).
- No spec delta: no OpenSpec capability for the new tree; engine untouched.
