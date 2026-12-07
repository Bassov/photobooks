## Proposal

Roadmap: `docs/roadmap/P5/rd-design-text.md`. UI ref: `uikit#/feature/text-frames`.

### Scope out

- The inspector's Text section, live parts, `From photo` (D17); the menu's `Edit text` (D14).
- `src/**`, `uikit/src/**`.

### Delta / Risk

- e2e locks empty (TX06), happy (TX05 selected), interact (Text tool click → caret, type, Esc keeps it selected).
- The new page moves two index pins (`e2e/kit-next-index.spec.ts`: Design 5, 37 features).
