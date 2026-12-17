## Implementation

- [x] 1. `src/polka/cover/sequence.ts` + `sequence.test.ts` (unit + PBT): the walk's order, steps and ends.
- [x] 2. `src/polka/cover/walk.ts`: `walk`, `useEnds`, `useScreenKeys`, `useEndKeys` (covered through the screens' tests).
- [x] 3. `CoverScreen.tsx`, `EndpaperScreen.tsx`: pagers and keys follow the walk (`CoverScreen.test.tsx`, `EndpaperScreen.test.tsx`).
- [x] 4. `SpreadHost.tsx` one edit: arrows, ends and end keys follow the walk (`SpreadHost.test.tsx`).
- [x] 5. `e2e/polka-cover-pager.spec.ts`: Q1–Q3.

## Manual test scenarios

1. Whole book → Cover; Next / → walk Front endpaper, `1 / N` … `N / N`, Back endpaper (Next off); ← back to the Cover (Previous off).
2. Endpapers off: Cover → `1 / N` … `N / N` (Next off), no endpaper.
3. Esc on the Cover, an endpaper and a spread with nothing picked → whole book; with a photo picked Esc lets it go first.

manual-qa: problem — the harness stops at the welcome screen (`start-session` intercepted by its header), all 3 scenarios "editor-shell missing"; known harness gap, not this change. Evidence instead: `e2e/polka-cover-pager.spec.ts` 4/4 passed locally (scenarios 1–3 as Q1 keys + arrows, Q2, Q3), `polka-spread-arrange` A2 3/3.
