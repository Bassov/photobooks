## Implementation

- [x] 1. `book/demo/custom.ts`: `ownFrames`, `customOf`, `customName`, `goneWords` + `custom.test.ts` (unit green).
- [x] 2. `useLayouts.ts`: `suiting`, `rowFor`; the bar's row from `rowFor` (`custom.test.ts` rowFor cases).
- [x] 3. `LayoutThumb`: `own` → `data-own`, no lift under the pointer (e2e `transform: none`).
- [x] 4. `BookDemo.tsx`: `take()` with the `layout-gone` toast, relaid frames, `BookStart.taken` (e2e toast / Undo).
- [x] 5. Scenarios 9, 10, 12 in `book/scenarios/layouts-shuffle/09-custom.ts`.
- [x] 6. `e2e/kit-next-book-custom.spec.ts`: scenarios + `#/demo` hand-off 4.6 (5/5 green).

## Manual test scenarios

1. `#/full/layouts-shuffle?scenario=Custom arrangement`: Custom tile first and pressed with its tooltip; pointer on `Hero + grid` shows five frames, leaving shows ten.
2. Press `Hero + grid`: toast `Pages 7–8 use Hero + grid. The arrangement you made is gone` above the bar; `Undo` brings ten frames and the Custom tile back.
3. `Custom, no layout suits`: one thumb, Shuffle off.

- OK 1–3 and the `#/demo` 4.6 walk: driven headless by `e2e/kit-next-book-custom.spec.ts` (5/5, 1440×900, no console error); `pnpm agent manual-qa` drives the prod editor shell, not the kit, so the kit-only change cites the e2e.
