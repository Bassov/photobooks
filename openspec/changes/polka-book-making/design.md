## Decisions

1. The show has its own phases `read → sort → fly → book`, kept in a store in `makingModel.ts`. `makingStore` paces
   them: `read` lasts while the gallery fills; `sort` starts once the store holds the date order; `fly` starts once
   the book is filled and the sort's kit time has passed. Only a making seen before `done` plays.
2. `MakingHost` draws the kit's `Making` in the table's `over`, whose parent `.pk-table` holds the `.pk-flatplan`
   that the flight needs. It also draws the kit's `StatusLine`. `making.css` hides the table view while the show
   reads and sorts.
3. `Skip` is a key or a press anywhere. It calls `skipMaking()` and `resetView`, and the show ends. The closing
   `runToast` comes once the store is `done`, with `Show` added when files were left out.
4. The flight plan follows the kit demo's rule. The tray's `placing` comes from the show store.
5. The seam `window.__polkaMaking.hold(phase)` is loaded only under `VITE_TEST_FIXTURES === '1'`.
6. Only kit parts are used; there are no new tokens and no page scroll. Run the `ui-review` skill before push.

## Touch-set & Test Plan

- Files: `src/polka/editor/slots/Making.tsx`, `src/polka/editor/making/MakingHost.tsx`,
  `src/polka/editor/making/makingModel.ts`, `src/polka/editor/making/makingModel.test.ts`,
  `src/polka/editor/making/making.css`, `src/polka/editor/making/testing/makingTestApi.ts`,
  `src/polka/editor/tray/TrayHost.tsx`, `e2e/polka-book-making.spec.ts`.
- Reuse: kit `Making`, `Making/timing.ts`, `runToast`, `StatusLine`; `photoRatio`; `state/toasts`, `state/view`.
- Tests: unit tests for the model; e2e K1–K5 with paint checks on K2 and K3.
