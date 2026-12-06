## Implementation

- [ ] 1. `demo/hosting.ts`: machine, shapes, reasons, words; `hosting` in `SettingsStart`
- [ ] 2. `OutLink`, `FormFoot`, `CopyBlock`, `HelpCard`
- [ ] 3. `KeyForm` and `HostingSection` (fail block, foot, swap link, status line, focus after a failure); mounted in `SettingsDemo` with the card
- [ ] 4. Scenarios HK01–HK07 under `settings/scenarios/settings-hosting/`
- [ ] 5. `e2e/kit-next-settings-keys.spec.ts`

## Manual test scenarios

1. HK01: five placeholders, `Connect` off; type five right values, `Connect` turns on.
2. HK03: three messages; correct the account, its message goes.
3. HK05: press `Connect`: busy, then connected (fails once).
4. HK06: step 3 of the card marked; `Copy` reads `Copied` for 2 s.
