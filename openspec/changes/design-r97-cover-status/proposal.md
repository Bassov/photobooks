## Proposal

Roadmap: `docs/roadmap/P5/design-r97-cover-status.md` (scope / Done when / Browser check). UI ref: `uikit#/feature/cover-editor`, `uikit#/feature/endpapers`.

### Scope out

- No kit edits; spread status (`frame/status.ts`) and `frame/place.ts` (PR #1337) untouched.
- The photo not drawn on the front / sheet (M288).

### Delta / Risk

- UI observables e2e locks: no line before a carry; line painted at the kit rect during a carry; gone after drop, Esc or release on the tray; toasts above the bar.
