## Implementation

- [x] 1. `cardParts.tsx` / `useFocusOnState.ts`: the row cards' shared parts (the start button, its waiting form,
      focus on a change of state) as the kit's `Cards/shared` draws them, over the door's closed parts
      (`useFocusOnState.test.tsx`).
- [x] 2. `publishModel.ts` + test: IP01–IP08 props from hosting, run, published record (`publishModel.test.ts`).
- [x] 3. `PublishCard.tsx` + test: Publish / Try again, Copy link (whole address), Open site, Settings
      (`PublishCard.test.tsx`).
- [x] 4. `siteModel.ts` + test: SE01–SE07 props from folder, run, other titles (`siteModel.test.ts`).
- [x] 5. `useSiteFolder.ts` + test; `SiteCard.tsx` + test (`useSiteFolder.test.ts`, `SiteCard.test.tsx`).
- [x] 6. `FinishHost.tsx` mounts both cards (+ test: Connect hosting closes the sheet, Settings on Hosting).
- [x] 7. e2e `e2e/polka-finish-site.spec.ts`: N1–N12 (12 passed locally); `polka-finish-sheet.spec.ts` S-pin of the
      off buttons turned on.

## Manual test scenarios

1. `?ui=polka&testLibrary`, Finish: Publish says what it needs without hosting; the website card offers
   `Choose folder…`.
2. A folder chosen: the card names it; `Save website` writes `dist/` and shows the counts and `npx serve dist`.

- manual-qa: problem (harness) — both scenarios stopped at the welcome screen: the header intercepts the
  `start-session` click (known harness issue, not product). Covered instead by `e2e/polka-finish-site.spec.ts` N1–N12
  (12 passed locally: no-hosting card, Connect hosting → Settings › Hosting, publish run/done/fail, Choose folder…,
  Save website writes `dist/` with counts and `npx serve dist`, foreign `dist`, refused write).
- ui-review: OK — kit closed parts only, no new tokens or CSS; each state's card height pinned by e2e (empty / happy
  / run / fail, layout smoke); keyboard path (Enter/Space copy, focus moves to the new state's button), `role=status`
  and `aria-valuetext` on the run; status is in words, not colour alone.
- Security (File System Access): write access is asked only inside the `Save website` press; handles stay in
  IndexedDB as today; the published summary holds no secret (hosting key shown by tail only, as before).
