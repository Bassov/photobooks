## Implementation

- [x] 1. `PhotoInFrame`: photo prop, ratio, pale layer `.pk-pif-extent` (z-index 1) with `PhotoExtent`; none when missing — `PhotoInFrame.tsx`, e2e `check 4: CR02 extent …`
- [x] 2. `PhotoInFrame`: extent press box + `ExtentCorners` inside the ring; corner drag via `sized`, `onGesture`, one `onMoved(from)`; wheel on the frame's own box only — e2e `check 4: a corner sizes the photo …`, `check 4: a click on the pale part …`
- [x] 3. `PhotoBar` given `Math.round(crop.zoom)`; `BookDemo` passes the photo — e2e `check 4: a corner sizes …` (integer zoom), `check 5: #/demo Arrange …`
- [x] 4. e2e `kit-next-book-arrange-photo.spec.ts`: checks 4 and 5 (Arrange), CR01 layer, old pins updated — commit 9071e71e

## Manual test scenarios

1. `#/full/crop-in-frame?scenario=Photo moved`: pale photo past the frame over paper and table, 1 px line, 4 corners; drag a corner → bar Zoom follows; Ctrl Z undoes it in one step.
2. Click the pale part over the lower-left photo: the hero stays selected; click the table at (1000, 300): let go.
3. `#/demo` Arrange → select a photo → layer and corners.
