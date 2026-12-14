## Proposal

Roadmap: `docs/roadmap/P5/polka-editor-frame.md` (SoT); UI ref `uikit#/feature/editor-chrome-toolbar`.

### Scope out

- P09b: table, camera, status line, narrow forms, Tab order.
- The slots' content (later items replace each stand-in).

### Delta / Risk

- No spec delta (`skip_specs`); old editor unchanged.
- `NotRebuilt` goes: its root rules move to `src/polka/root.css` (Start, Unsupported keep their pixels).
- Observables: Undo / Redo off on an empty history; bar parts and order as the kit's; a rename names Undo's step,
  Ctrl Z takes it back, Redo names it; a long title is cut with its tooltip.
