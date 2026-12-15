## Implementation

- [ ] 1. `boundsOf`, `angleOf`, `LABEL_ROOM_PX` into `design/types.ts` with unit tests; demo modules re-export.
- [ ] 2. `DesignTable`, `sizeOnly`, `TableTurn`, `pressedFrame`, `pressedHandle`, `pressedGuide` into `DesignSurface/DesignTable.tsx`.
- [ ] 3. `DesignSurface/Layers.tsx`: the non-printing layers over `paper`, slots `under`, `masters`, `typing`, `crop`, `carried`; no `demo/` or sample import.
- [ ] 4. `CropBox` `picture?`, `CarriedCopy` `paper`; `DesignSurface.tsx` the wrapper with re-exports.
- [ ] 5. Door lines held back (need `DESIGN_MODULES`), named in the PR body.

## Manual test scenarios

N/A: kit-only split with no pixel change; the kit design e2e specs run unedited and the built stylesheet is byte-identical.
