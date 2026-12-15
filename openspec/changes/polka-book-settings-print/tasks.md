## Implementation

- [x] 1. `settingsModel`: page numbers, shop, material, lamination in `valueOf` / `opsOf`; shops list (+ unit test).
      Evidence: `settingsModel.test.ts` round-trips; `check:fast` OK.
- [x] 2. `shopWords.ts`: the book's shop key from `printIssues`, the six sentences in the kit's order (+ unit test).
      Evidence: `shopWords.test.ts`; `stryker:diff` OK.
- [x] 3. `BookSettingsHost`: the store's shops, `printIssues`; host test pins the drawn warnings. Evidence:
      `BookSettingsHost.test.tsx`.
- [x] 4. `barModel` size button on, `stepWords` `Print shop`; their pins. Evidence: `barModel.test.ts`, `Bar.test.tsx`,
      `stepWords.test.ts`.
- [x] 5. `e2e/polka-book-settings-print.spec.ts` (S1, S2, S4–S8); `polka-book-settings.spec.ts` opens by the button;
      bar / frame e2e pins. Evidence: 7/7 new e2e pass locally; `test:e2e:changed:quiet` OK.

## Manual test scenarios

1. Size button → Book settings under it, focus on Page size; Esc → focus back on the button.
2. Page numbers off and on, Inner; a shop of your own with its line and warnings; material, lamination, undo.

manual-qa: both scenarios blocked at the welcome screen (the header intercepts `start-session`; harness problem, not
the change). Evidence instead: `e2e/polka-book-settings-print.spec.ts` S1/S2/S8 (popover under the button, focus on Page
size, Esc returns focus) and S4–S6 (numbers painted outer/inner, shop list, line, warnings, material, lamination, one
undo step each), all passing locally.

ui-review: OK. Kit `BookSettings` drawn as is (no new chrome, tokens or primitives); keyboard path and focus return
(S1/S8); rows disabled while Show is off (S4); warnings are sentences, not colour only (S5); a 560 px window scrolls
inside the popover and not the page (S7).
