## Implementation

- [ ] 1. Door: `BookSettingsView`, `settings`, `shop` on `kitCover.ts` + `COVER_MODULES` end + door test.
- [ ] 2. `src/polka/cover/settingsModel.ts` + unit test (round-trip).
- [ ] 3. `src/polka/cover/BookSettingsHost.tsx` + test; `slots/BookSettings.tsx` draws it.
- [ ] 4. `e2e/polka-book-settings.spec.ts`: sizes, Custom, wrong number, Orientation, Pages range, fewer pages + Undo, Endpapers, rects vs kit.

## Manual test scenarios

1. `?ui=polka&testLibrary`, open Book settings (bar `onSize`): pick A4, type W 250, type 30, turn the book, set fewer pages and Undo, switch Endpapers off.
