## Proposal

Roadmap: `docs/roadmap/P5/rd-frame-table.md`. UI ref: `uikit#/feature/editor-chrome-toolbar`.

### Scope out

- Table content, rulers, other frame parts (`rd-book`, `rd-design`, R2/R5/R8/R9).
- Interface size (D8); `src/**`, `uikit/src/**`.

### Delta / Risk

- `StatusLine` loses `action` (one consumer, the rd-foundation card); its e2e pins move.
- e2e: empty (whole book), happy (fit 86 %), interact (zoom, menu, pan); no page scroll, the table clips.
