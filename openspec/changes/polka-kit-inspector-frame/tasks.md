## Implementation

- [x] 1. `design/Inspector/{values,limits,styles}.ts`: the pure parts of `demo/{inspector,limits,styles}.ts`; the
      demo files re-export (`uikit/src/design/Inspector/values.ts`, `limits.ts`, `styles.ts`).
- [x] 2. `frameMm`, `rangeOf`, `withMm` take `spreadMm` (default `DEFAULT_SPREAD_MM`); test
      `uikit/src/design/Inspector/values.test.ts`.
- [x] 3. `PhotoSection`: `photo` as `DesignPhoto`, `tone`, `onReview` by props; `book/SpreadPaper/Slot` for the
      missing thumb; crop controls in `design/Inspector/crop.ts`; test `uikit/src/design/Inspector/PhotoSection.test.ts`.
- [x] 4. `FrameSection`, `SeveralSections` import from `./values`, `./limits`, `./styles`; `FramePanel`,
      `InspectorDemo` pass `tone`.

## Manual test scenarios

N/A: kit-internal split with no pixel change; the kit design e2e specs for `pk-insp-*` run unedited.
