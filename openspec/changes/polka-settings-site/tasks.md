## Implementation

- [ ] 1. Open the Settings door to `settings/Site/SiteFields` (`kitSettings.ts`, `SETTINGS_MODULES`, `kitSettings.test.ts`).
- [ ] 2. `src/polka/settings/siteModel.ts` + `siteModel.test.ts`: values, keep, limits, hook.
- [ ] 3. `src/polka/settings/sections/Site.tsx` with the kit's `SiteFields` + `Site.test.tsx`; `sections.test.ts` lists Site.
- [ ] 4. `e2e/polka-settings.spec.ts`: I1–I6; L1's list reads Library, Site.

## Manual test scenarios

1. `?ui=polka&testLibrary=1`, open Settings → Site: three empty fields with `Polka`, `Your name`, `A line or two about your books`.
2. Type an author, Tab: the Intro's placeholder reads `Books by <author>.`; reload: kept.
3. Type in a field, Esc: the kept value is back, focus stays, Settings stays open.
