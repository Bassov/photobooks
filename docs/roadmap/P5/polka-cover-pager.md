# polka-cover-pager

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-cover-pager
Status: done

## Scope

P36b of `rd-prod-w5` (spec §7 P36b, Musts Q1–Q3; §11 "the pager runs Cover, front endpaper, spreads, back
endpaper"). After P36a `polka-endpapers` and P21 `polka-designed-spread`. D8 override: no interface size, no
125/150 % checks. D9: never raise missing Cyrillic. UI ref `uikit#/feature/endpapers`, `cover-editor`.

- [x] `src/polka/cover/sequence.ts` (+ unit + property tests): the order Cover, Front endpaper (when endpapers are
      on), the spreads, Back endpaper (when on); pure.
- [x] `src/polka/cover/CoverScreen.tsx`, `src/polka/cover/EndpaperScreen.tsx` (+ their tests): their pagers follow
      the sequence.
- [x] One edit of `src/polka/editor/spread/SpreadHost.tsx`: Previous on page 1 and Next on the last page follow the
      sequence.
- [x] `e2e/polka-cover-pager.spec.ts`: Q1–Q3.

## Done when

- Q1: ← → walk Cover → Front endpaper → `1` … last → Back endpaper and back; Previous is off on the Cover, Next off
  on the last screen.
- Q2: with endpapers off the walk has no endpaper.
- Q3: Esc with nothing picked returns to the whole book from each of Cover, endpaper and spread.
- `polka-cover*.spec.ts`, `polka-endpapers*.spec.ts` still green; typecheck, deps, knip, check:polka-tree, lint
  (complexity ≤15), stryker ≥85 on own files.

- **Browser check:** `?ui=polka&testLibrary`: open the Cover from the whole book, Next → Front endpaper → page 1,
  last page Next → Back endpaper (Next off), Previous back to the Cover (Previous off); endpapers off → no endpaper
  in the walk; Esc from each screen → the whole book.

## Hard nos

Off limits: `src/polka/editor/design/**`, `src/polka/editor/masters/**`, `src/polka/editor/EditorScreen.tsx`,
`frame/barModel.ts`, `src/polka/kitDesign.ts`, `src/polka/kitFrame.ts`, `scripts/check-polka-tree.mjs`,
`.dependency-cruiser.cjs`, `knip.json`, `uikit/**`, `src/core/**`, `src/editor/**` (use only), `src/site/**`,
`src/shelf/**`, `src/polka/shortcuts/**`, `vite.config.ts`, `package.json`, `quality/**`, `playwright.config.ts`.
