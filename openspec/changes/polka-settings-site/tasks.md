## Implementation

- [x] 1. Open the Settings door to `settings/Site/SiteFields` (`kitSettings.ts`, `SETTINGS_MODULES`, `kitSettings.test.ts`).
- [x] 2. `src/polka/settings/siteModel.ts` + `siteModel.test.ts`: values, keep, limits, hook.
- [x] 3. `src/polka/settings/sections/Site.tsx` with the kit's `SiteFields` + `Site.test.tsx`; `sections.test.ts` lists Site.
- [x] 4. `e2e/polka-settings.spec.ts`: I1–I6; L1's list reads Library, Site.

## Manual test scenarios

1. `?ui=polka&testLibrary=1`, open Settings → Site: three empty fields with `Polka`, `Your name`, `A line or two about your books`.
2. Type an author, Tab: the Intro's placeholder reads `Books by <author>.`; reload: kept.
3. Type in a field, Esc: the kept value is back, focus stays, Settings stays open.

manual-qa (2026-12-15): problem (harness): `pnpm agent manual-qa` times out on the old welcome screen's
`start-session` click (the header intercepts it), so Settings is never reached. Product evidence instead:
e2e I3 (scenario 1), I2 + I3 (scenario 2), I2 (scenario 3) in `e2e/polka-settings.spec.ts`, green locally.
