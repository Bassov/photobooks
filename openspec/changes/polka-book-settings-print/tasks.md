## Implementation

- [ ] 1. `settingsModel`: page numbers, shop, material, lamination in `valueOf` / `opsOf`; shops list (+ unit test).
- [ ] 2. `shopWords.ts`: the book's shop key from `printIssues`, the six sentences in the kit's order (+ unit test).
- [ ] 3. `BookSettingsHost`: the store's shops, `printIssues`; host test pins the drawn warnings.
- [ ] 4. `barModel` size button on, `stepWords` `Print shop`; their pins.
- [ ] 5. `e2e/polka-book-settings-print.spec.ts` (S1, S2, S4–S8); `polka-book-settings.spec.ts` opens by the button;
      bar / frame e2e pins.

## Manual test scenarios

1. Size button → Book settings under it, focus on Page size; Esc → focus back on the button.
2. Page numbers off and on, Inner; a shop of your own with its line and warnings; material, lamination, undo.
