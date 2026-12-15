## Implementation

- [x] 1. `boundsOf`, `angleOf`, `LABEL_ROOM_PX` into `design/types.ts` with unit tests; demo modules re-export (`types.test.ts`, cdbfc8e).
- [x] 2. `DesignTable`, `sizeOnly`, `TableTurn`, `pressedFrame`, `pressedHandle`, `pressedGuide` into `DesignSurface/DesignTable.tsx` (cdbfc8e).
- [x] 3. `DesignSurface/Layers.tsx`: the non-printing layers over `paper`, slots `under`, `masters`, `typing`, `crop`, `carried`; no `demo/` or sample import (cdbfc8e).
- [x] 4. `CropBox` `picture?`, `CarriedCopy` `paper`; `DesignSurface.tsx` the wrapper with re-exports (cdbfc8e; kit design e2e 332 passed unedited; `uikit/dist/assets/style.css` byte-identical to main).
- [x] 5. Door lines held back (need `DESIGN_MODULES`), named in the PR body.

## Manual test scenarios

N/A: kit-only split with no pixel change; the kit design e2e specs run unedited and the built stylesheet is byte-identical.
