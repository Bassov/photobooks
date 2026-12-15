## Implementation

- [x] 1. Door: `BookSettingsView` and `settings` on `kitCover.ts`, at the end of `COVER_MODULES`, plus the door test (`src/polka/kitCover.test.ts`; `cover/shop` is left out because its `cm` clashes). The kit types needed fixing for strict tsc. fdb0dc2a
- [x] 2. `src/polka/cover/settingsModel.ts` + unit test (round-trip, `settingsModel.test.ts`). fdb0dc2a, ad8a61ac
- [x] 3. `src/polka/cover/BookSettingsHost.tsx` + test; `slots/BookSettings.tsx` draws it. fdb0dc2a, ad8a61ac
- [x] 4. `e2e/polka-book-settings.spec.ts` (6 green at 1440): sizes, Custom, wrong number, Orientation, Pages range, fewer pages + Undo, Endpapers, and rects against the kit. fdb0dc2a

## Manual test scenarios

1. `?ui=polka&testLibrary`, open Book settings (bar `onSize`): pick A4, type W 250, type 30, turn the book, take pages away and Undo, switch Endpapers off.
   - problem (harness): `pnpm agent manual-qa` stopped at the welcome screen, where the header intercepts the `start-session` click. It never reached the editor. The scenario is covered by `e2e/polka-book-settings.spec.ts` (6 passed, 1440).
