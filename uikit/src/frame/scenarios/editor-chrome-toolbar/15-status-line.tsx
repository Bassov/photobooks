import { FrameDemo } from "../../demo/FrameDemo"

/* A15 (spec 5, hand-off `06b`, 4.1): A03 with rulers on and a guide's sentence held under them; a drag over the
   table shows the hand-off's other samples in turn (kit only) and the line leaves when the drag ends. */
export const name = "Status line"

const HELD = (
  <>
    Vertical guide at <b>62.6 mm</b> on the left page
  </>
)

const SAMPLES = [
  "Drop on another photo to swap them, or on the tray to take it out",
  <>
    <b>3 photos</b> in hand. Drop on a frame, a spread, or between two spreads
  </>,
  "Click a photo in the tray for this frame. Esc keeps this one",
  HELD,
]

export function Demo() {
  return <FrameDemo start={{ mode: "design", view: "spread" }} rulers status={{ held: HELD, samples: SAMPLES }} />
}
