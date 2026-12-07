## Proposal

Roadmap: `docs/roadmap/P5/rd-design-clipboard.md` (scope / Done when / Browser). UI ref: `uikit#/feature/frame-context-menu`.

### Scope out

- The menu's photo rows and the text inspector (D17, D18, D20).
- `src/**` and the old kit `uikit/src/**`.

### Delta / Risk

- Kit demo only, no spec delta. Observables: empty (Paste off; empty/text frames leave silently), happy (copy
  sentence, paste selected, Del toast), interact (Undo / Ctrl Z restore frame and photo).
