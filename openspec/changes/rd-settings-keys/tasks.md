## Implementation

- [x] 1. `demo/hosting.ts`: machine, shapes, reasons, words; `hosting` in `SettingsStart` (09b5e569)
- [x] 2. `OutLink`, `FormFoot`, `CopyBlock`, `HelpCard` (09b5e569; e2e HK01, HK05)
- [x] 3. `KeyForm` and `HostingSection` (fail block, foot, swap link, status line, focus after a failure); mounted in `SettingsDemo` with the card (09b5e569; e2e "outlines per reason, six")
- [x] 4. Scenarios HK01–HK07 under `settings/scenarios/settings-hosting/` (09b5e569)
- [x] 5. `e2e/kit-next-settings-keys.spec.ts` (10 passed locally)

## Manual test scenarios

The agent's manual QA cannot drive the kit (it waits for the product's editor shell). The kit-only walk is covered by the e2e and `pnpm uikit:qa:quick` (63 passed, 0 console errors):

1. HK01: five placeholders, `Connect` off; type five right values, `Connect` turns on. OK (e2e "typing five right values turns Connect on").
2. HK03: three messages; correct the account, its message goes. OK (e2e HK03).
3. HK05: press `Connect`: busy, then connected (fails once). OK (e2e HK05).
4. HK06: step 3 of the card marked; `Copy` reads `Copied` for 2 s. OK (e2e HK06, HK05 under `page.clock`).
