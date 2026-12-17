## Implementation

- [ ] 1. `design/panel/StylesHost.tsx` (+ test): own styles, list choice, Mat / Line / Corners clamped, one step per
      commit.
- [ ] 2. `design/panel/SaveStyleHost.tsx` (+ test): the kit's dialog → `newFrameStyle`; empty and taken names.
- [ ] 3. `design/panel/FramePanel.tsx` (+ test): hosts the styles part.
- [ ] 4. `e2e/polka-design-styles.spec.ts`: I3, I4, I6 `framestyle-arrange`.

## Manual test scenarios

1. `?ui=polka&testLibrary`, open a spread, `Design`, pick a photo frame; Style → `White mat`: a white mat shows;
   Mat 6 + Enter: the mat widens; `Save as a style…`, `Mine`, `Save style`: the list shows `Mine` under `Your own`.
