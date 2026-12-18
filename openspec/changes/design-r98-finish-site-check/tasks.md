## Implementation

- [x] 1. M293: `answered` in `useSiteFolder`, `siteRunAfterPick` in `siteModel`, used by `SiteCard`. Evidence:
      `siteModel.test.ts` "siteRunAfterPick (round 98 M293)", `useSiteFolder.test.ts` "a folder chosen answers the end
      on the card…", `SiteCard.test.tsx` "a folder chosen after the failure…".
- [x] 2. M294: `checkBook.ts` (`withPixelSizes`, `openBookForCheck`) for `useCheck` and `checkOpenBook`. Evidence:
      `checkBook.test.ts`, `finishCheck.test.ts` "the low-res rows of a book made from a folder (round 98 M294)".
- [x] 3. e2e `e2e/polka-finish-site-check.spec.ts` "M293: …", "M294: …" (both pass locally at 1440 × 900).

## Manual test scenarios

1. `?ui=polka&testLibrary`, Finish: choose another program's folder, Save website fails, Choose folder… picks a new
   one: the card says `Goes into <name>/dist…` at once, `Save website` focused.
2. A book made from a folder with a small photo: the tray's `N low-res`, Finish lists the ppi rows with page and Show.

- problem (harness entry, not reached): `pnpm agent manual-qa` times out on the welcome screen's `start-session`
  (the welcome `<header>` intercepts the pointer; inherited from main). Both scenarios are covered by
  `e2e/polka-finish-site-check.spec.ts` M293 / M294 (OK locally, 1440 × 900, DOM + paint probe).
- ui-review: OK. No new tokens or primitives; focus on `Save website` after the pick; empty (`Nothing is uploaded.`),
  happy, interact (`Change folder…`) asserted in e2e.
