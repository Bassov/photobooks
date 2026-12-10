## Implementation

- [ ] 1. `PhotoInFrame`: photo prop, ratio, pale layer `.pk-pif-extent` (z-index 1) with `PhotoExtent`; none when missing
- [ ] 2. `PhotoInFrame`: extent press box + `ExtentCorners` inside the ring; corner drag via `sized`, `onGesture`, one `onMoved(from)`; wheel on the frame's own box only
- [ ] 3. `PhotoBar` given `Math.round(crop.zoom)`; `BookDemo` passes the photo
- [ ] 4. e2e `kit-next-book-arrange-photo.spec.ts`: checks 4 and 5 (Arrange), CR01 layer, old pins updated

## Manual test scenarios

1. `#/full/crop-in-frame?scenario=Photo moved`: pale photo past the frame over paper and table, 1 px line, 4 corners; drag a corner → bar Zoom follows; Ctrl Z undoes it in one step.
2. Click the pale part over the lower-left photo: the hero stays selected; click the table at (1000, 300): let go.
3. `#/demo` Arrange → select a photo → layer and corners.
