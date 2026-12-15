## Decisions

1. `useSetup.ts`: one setup machine per tab (as `useKeys`), so a run goes on when Settings is left; `onDone` reloads the keys summary (→ the kept key's fresh page) and resets the setup to step 1.
2. `setupModel.ts` (pure): machine state → `SetupWayView` props with the product's rules (Spec §7 P45c table).
3. Security: the kit's token field becomes a native uncontrolled input in React Aria's wiring (as `KeyForm`'s secret). `SetupHost` reads it at `Continue` and empties it before `start`; `Change` remounts it empty.
4. Kit gap: a step-1 failure the kit's stops do not name gets a new optional `fail` block prop on `SetupWayView`.
5. `Hosting.tsx`: no key and `way === 'setup'` → the setup way; swap links both ways (none while replacing).
6. UI: no new tokens or primitives (kit parity); skill `ui-review` on the setup way.

## Touch-set & Test Plan

| Path                                              | Why                                                                  |
| ------------------------------------------------- | -------------------------------------------------------------------- |
| `src/polka/settings/SetupHost.tsx`                | the setup way                                                        |
| `src/polka/settings/SetupHost.test.tsx`           | token read once, emptied                                             |
| `src/polka/settings/setupModel.ts`                | state → props                                                        |
| `src/polka/settings/setupModel.test.ts`           | mapping                                                              |
| `src/polka/settings/useSetup.ts`                  | the tab's machine                                                    |
| `src/polka/settings/useSetup.test.ts`             | singleton, onDone                                                    |
| `src/polka/settings/sections/Hosting.tsx`         | way switch, swap                                                     |
| `src/polka/settings/sections/Hosting.test.tsx`    | way, swap                                                            |
| `src/polka/kitSettings.ts`                        | door lines                                                           |
| `src/polka/kitSettings.test.ts`                   | door count                                                           |
| `scripts/check-polka-tree.mjs`                    | gate config: register the new door modules (`SETTINGS_MODULES` only) |
| `uikit/src/settings/Hosting/SetupWayView.tsx`     | native token input, `fail`                                           |
| `uikit/src/settings/Hosting/SetupWayView.test.ts` | token pin                                                            |
| `e2e/polka-hosting-setup.spec.ts`                 | HS01–HS12                                                            |
| `e2e/polka-hosting.spec.ts`                       | keys way via swap; HK01 swap pin                                     |

Tests: unit per file above; e2e rects/type vs kit scenarios, paint for HS03, HS09, HS10, the token pin.
