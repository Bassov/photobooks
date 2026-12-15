## Implementation

- [ ] 1. Door: `kitSettings.ts` (+ test) and `SETTINGS_MODULES` open `settings/hosting`, `HelpCard`, `KeptKey`.
- [ ] 2. `hostingModel.ts` + unit tests (fields, sentences, readiness, outlines, fail block, kept view).
- [ ] 3. `useKeys.ts` + unit test (one machine, load on mount).
- [ ] 4. `sections/Hosting.tsx` (keys way, help card, kept key, focus; secret uncontrolled) + unit test; section listed.
- [ ] 5. `e2e/polka-hosting.spec.ts` HK01–HK12; list pins in `polka-settings`, `polka-print-shops`.

## Manual test scenarios

1. `?ui=polka`, open Settings › Hosting: five fields, help card at the right; type five right values → `Connect` on.
2. A wrong account + Tab: the kit's sentence under it; a held check answered `key`: key fields outlined.
