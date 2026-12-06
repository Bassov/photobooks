## Implementation

- [x] 1. `SetupSteps` / `SetupStep`: numbers, tick, done result + Change, to come, open body (`e2e/kit-next-settings-setup.spec.ts` HS01, HS04)
- [x] 2. `AddressField` and `OutCommand` (HS05, HS06, HS08)
- [x] 3. `demo/hosting.ts` setup way: step, stop, `checkSetup`, `changeAccount`, shapes, words (HS02–HS05, HS08)
- [x] 4. `demo/SetupWay.tsx` + `HostingSection` branch and focus (HS02, HS04, HS05, HS08)
- [x] 5. Scenarios HS01–HS08; the not-built pins moved (`kit-next-pages`, `kit-next-settings-page`)

## Manual test scenarios

1. `/uikit/next/#/full/settings-hosting-setup?scenario=Not connected`: paste a 40-letter token, Continue, step 2 opens; Change brings step 1 back empty.
2. `?scenario=No domain`: Check again, the address form opens.

- Harness: `pnpm agent manual-qa` cannot drive the kit (it waits for the prod editor shell); both walks are covered by `e2e/kit-next-settings-setup.spec.ts` (HS01, HS04, HS08: 9/9 green) and `pnpm uikit:qa:quick` (63 passed).
- ui-review: pass; [low] `Set up hosting` stands without a run until T9.
