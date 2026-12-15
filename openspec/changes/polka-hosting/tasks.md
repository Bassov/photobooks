## Implementation

- [x] 1. Door: `kitSettings.ts` (+ test) and `SETTINGS_MODULES` open `settings/hosting`, `HelpCard`, `KeptKey`.
      (73b8b20, `kitSettings.test.ts`, `pnpm check:polka-tree`)
- [x] 2. `hostingModel.ts` + unit tests (fields, sentences, readiness, outlines, fail block, kept view).
      (73b8b20, `hostingModel.test.ts`)
- [x] 3. `useKeys.ts` + unit test (one machine, load on mount). (73b8b20, `useKeys.test.ts`)
- [x] 4. `sections/Hosting.tsx` (keys way, help card, kept key, focus; secret uncontrolled) + unit test; section
      listed. (73b8b20, `Hosting.test.tsx`)
- [x] 5. `e2e/polka-hosting.spec.ts` HK01–HK12; list pins in `polka-settings`, `polka-print-shops`. (73b8b20,
      957e161; 13/13 green)
- [x] 6. Kit `KeyForm`: the secret a native uncontrolled input, no `value` attribute ever carries it (957e161;
      e2e `the secret: …` pin; kit settings specs 48/48).

## Manual test scenarios

1. `?ui=polka`, open Settings › Hosting: five fields, help card at the right; type five right values → `Connect` on.
2. A wrong account + Tab: the kit's sentence under it; a held check answered `key`: key fields outlined.

manual-qa (2026-12-15): harness blocker on both, "expected editor-shell visible / observed missing" (the harness
waits for the old editor shell, not `?ui=polka`). Evidence instead: e2e `polka-hosting.spec.ts` HK01, HK02, HK03,
HK05–HK07 `key` (13/13 green locally).
