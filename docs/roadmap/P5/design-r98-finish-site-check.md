# design-r98-finish-site-check

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item design-r98-finish-site-check
Status: done

Round 98 M293, M294 (Designer parity rd-prod-w6 p1 NOT PASS; Wave Spec rd-prod-w6). The kit (`uikit/src/finish/**`) is
the reference; fix in prod. D8: no interface size, no 125/150 % checks. D9: never raise missing Cyrillic.

## Scope

- [ ] M293 `src/polka/finish/{useSiteFolder.ts,siteModel.ts,SiteCard.tsx}`: a folder chosen on the website card
      answers the run's end on the card: after `The website was not saved` (another program's folder),
      `Choose folder…` turns the card at once into the kit's "Failed, another folder" pressed: `Goes into <folder>/dist…`,
      `Change folder…`, `Save website`, the sheet open. Every path that sets the folder goes through `choose`:
      `Choose folder…` at rest, `Change folder…`, `Choose folder…` after a failure, `Save website` with none chosen.
      A later run's end shows again.
- [ ] M294 `src/editor/print/checkBook.ts` (new), `src/editor/print/startPrint.ts`, `src/polka/finish/useCheck.ts`:
      the print check reads each photo's pixel size as the tray's low-res count does (decoded this session, else
      the record). A book made from a folder keeps decoded sizes in the session only, so `preflight` found no ppi
      rows. Both callers of the check (the Finish sheet's `checkList`, the old dialog's `checkOpenBook`) read
      `openBookForCheck()`.
- [ ] Unit: `finishCheck.test.ts` low-res rows (150 / 100 and Generic 200 / 150, the folder record shape),
      `checkBook.test.ts`, `siteModel.test.ts`, `useSiteFolder.test.ts`, `SiteCard.test.tsx`.
- [ ] e2e: `e2e/polka-finish-site-check.spec.ts`.
- **Browser check:** the new e2e spec at 1440 × 900 (Playwright, `?ui=polka`).

## Done when

- A library with another program's `dist` folder: Save website fails, `Choose folder…` (stubbed picker) and the card
  reads `Goes into <name>/dist…` with `Change folder…` and `Save website`, focus on `Save website`, without closing
  the sheet (DOM + paint probe of the card); `Change folder…` follows the next folder.
- A book made from a folder with one photo under 150 ppi (page 12) and one under 200 ppi (page 11) in its frame: the
  check lists `1 photo under 150 ppi` (a shop may refuse, bold) and `1 photo under 200 ppi` (to look at), each with
  its page and `Show`; the tray's `N low-res` equals the rows' photo count. The product's one print shop is Generic
  (warn 200, min 150); the kit sample's 150 / 100 shop is covered by unit tests.
- typecheck, deps, knip, lint, stryker ≥ 85 on touched files, `pnpm test:e2e:changed:quiet` green.
