## Proposal

Roadmap: `docs/roadmap/P5/polka-book-settings.md` (scope / Done when / Browser SoT). UI ref `uikit#/feature/book-settings`.

### Scope out

- The size button stays off (`frame/barModel.ts` is #1222's); Show / Position / numbers, Print shop list, warnings, material: P37c.

### Delta / Risk

- No view-state opener exists (`settingsOpen` lives in off-limits `EditorScreen.tsx`); e2e calls the bar's `onSize` prop.
- Observables: closed, no `.pk-bs`; open, the focus is on `Page size` and the rows match the kit's. No page-level scroll: the popover is the only scrollport, the kit's own.
