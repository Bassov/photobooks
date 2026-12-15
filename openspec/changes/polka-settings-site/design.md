## Decisions

1. **The kit draws, the store keeps.** `sections/Site.tsx` renders the kit's `SiteFields` (no product CSS, no new tokens) with `values` from `useSiteValues()` and `onKeep` → `keepSite(patch)`; `titleMax` / `authorMax` come from `SITE_TEXT_MAX` (80). Keep on leave / Enter, Esc put-back with focus kept, the Intro's 160, the count and the line-break rule are the kit's `useKept` / `SiteFields`; the product adds no key handling.
2. **`siteModel.ts` is the seam** (pure + one hook): `siteValues(settings)` maps the store's optional fields to `SiteValues` (`''` when absent); `keepSite(patch)` calls `setSiteSettings` (trim, collapse, clip as today: `parseSiteSettings`), a cleared field writes `''` (absent); `SITE_LIMITS = { titleMax, authorMax }`; `useSiteValues()` is `useSyncExternalStore(subscribeSiteSettings, getSiteSettings)` mapped through `siteValues` with a stable result per snapshot.
3. **The door.** `SiteFields` is not on `kitSettings.ts` (KS1's door line never landed). One `export *` line for `settings/Site/SiteFields` plus its `SETTINGS_MODULES` entry (T1/T6) and `kitSettings.test.ts`'s list; its closure (`ui/`, `settings/`) is inside T6's allow list. If the app's strict tsc refuses it, stop (kit off limits).
4. **The list.** `Site` stops being `null`, so `listedSections()` reads `['Library', 'Site']`; `sections.ts` is unedited.
5. **I6 export.** The polka tree has no export yet: the test library (`?ui=polka&testLibrary=1`) keeps the values in `library.json`, and the same library under the old tree (`/?testLibrary=1`) exports through `fixtures/siteExport.ts`.

## Touch-set & Test Plan

| File                                        | Why                                                                              |
| ------------------------------------------- | -------------------------------------------------------------------------------- |
| `src/polka/settings/sections/Site.tsx`      | the section                                                                      |
| `src/polka/settings/siteModel.ts`           | the seam                                                                         |
| `src/polka/settings/siteModel.test.ts`      | unit                                                                             |
| `src/polka/settings/sections/Site.test.tsx` | unit: keep / Esc through the kit                                                 |
| `src/polka/settings/sections.test.ts`       | Site listed                                                                      |
| `src/polka/kitSettings.ts`                  | door line `SiteFields`                                                           |
| `src/polka/kitSettings.test.ts`             | the door's module list                                                           |
| `scripts/check-polka-tree.mjs`              | `SETTINGS_MODULES` entry (gate config: one allowed module more, rules unchanged) |
| `e2e/polka-settings.spec.ts`                | I1–I6; L1's list reads Library, Site                                             |

- Unit: siteModel (values, keep: trim, collapse, 80/160 clip, line break → space, clear), Site (Enter keeps, Esc puts back + focus, Intro placeholder follows Author).
- e2e: I1 parity with kit `Site`, I2 Tab/reload/Esc, I3 placeholders `Site, no values`, I4 count 149/150/160 vs `Site, near the end`, I5 Cyrillic author + face + paint, I6 three exported values.
