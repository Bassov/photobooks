## Implementation

- [x] 1. `useSheet`: contact layout memoized; steppers follow and keep the held grid (one Undo step each) — `e2e/kit-next-demo-fix-layouts.spec.ts` test 1.
- [x] 2. `clearOf` / `gridOf` in `layouts.ts`, `clearOfText` in `paper.ts` — `layouts.test.ts`.
- [x] 3. Apply `clearOfText` in BookDemo `shown`, `bookOps.shuffled`, SheetDemo `over`, Design `relaid` — e2e test 2.

## Manual test scenarios

1. `#/demo?scenario=Spread` › `All layouts` › `Contact sheet`: 6 frames, the photos in the first; `Fewer` on Columns → 4; Undo → 6; Undo → the layout before.
2. Same place, the bar's `Three and one`: page 8's photo starts under the title, the title reads clear.

- OK 1: `e2e/kit-next-demo-fix-layouts.spec.ts` test 1 (6 / 4 / 6 / 9, Undo back, no errors); manual-qa cannot drive the kit, `uikit:qa:quick` 63/0.
- OK 2: test 2 (no rect overlap, `elementsFromPoint` hits no photo at the title).
