# design-r100-settings-start

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item design-r100-settings-start
Status: done

## Scope

- [x] **M297** (Designer parity rd-prod-w7 p1): while no library folder is chosen (fresh profile), the `Settings` row in Start's "…" menu is off (`aria-disabled="true"`, the kit's off row look); pressing it opens nothing and raises no toast (also after Back/Esc). With a folder chosen the row works as today. Every caller that can open Settings or reach the recent-library toast with no folder is listed in the PR body as fixed or left out with a reason.
- [x] **M298**: Hosting keeps the keyboard's place as in the kit: `Replace key…` → `Cancel` puts focus on `Check again`; `Forget key…` → `Forget key` puts focus on the first field of the form that opens.
- **Browser check:** new `e2e/polka-settings-nolib-focus.spec.ts` (fresh profile Start menu row off, no toast; Hosting focus after Cancel / Forget key).

## Done

One rule, `noLibraryChosen` (`src/polka/settings/libraryModel.ts`), turns `Settings` off in Start's and the sample trip's "…" and keeps `readLibrary` from listing (no recent-library toast) with no folder; Hosting focuses `Check again` after a replace is cancelled and the first field of the opening way after `Forget key`.
