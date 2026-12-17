## Implementation

- [x] 1. `design/panel/StylesHost.tsx` (+ test): own styles, list choice, Mat / Line / Corners clamped, one step per
      commit. Evidence: `StylesHost.test.tsx` (7 tests), e523b8c3.
- [x] 2. `design/panel/SaveStyleHost.tsx` (+ test): the kit's dialog → `newFrameStyle`; empty and taken names.
      Evidence: `SaveStyleHost.test.tsx` (5 tests), e523b8c3.
- [x] 3. `design/panel/FramePanel.tsx` (+ test): hosts the styles part. Evidence: `FramePanel.test.tsx` "edits the
      frame's style by its numbers (P25c)", e523b8c3.
- [x] 4. `e2e/polka-design-styles.spec.ts`: I3, I4, I6 `framestyle-arrange`. Evidence: 6 passed locally.

## Manual test scenarios

1. `?ui=polka&testLibrary`, open a spread, `Design`, pick a photo frame; Style → `White mat`: a white mat shows;
   Mat 6 + Enter: the mat widens; `Save as a style…`, `Mine`, `Save style`: the list shows `Mine` under `Your own`.
