import { RULER_PX } from "../../design/types"

/** Room the Fit keeps clear under the band (Studio kit.js `canvas` with a band: the canvas 40 px down, the spread
 *  centred above the bar's 76): at 1440 × 900 the spread is 1056 × 396 at 42, 262 of the window, the table 1140 ×
 *  844 with no photos line. The top is the band's 40 and the 18 that centring in the Studio's shorter canvas leaves. */
export const MASTER_INSETS = { top: 58, right: 42, bottom: 94, left: 42 } as const
/** With `Rulers` on, the room their 22 px take along the top and the left, as Design's `RULER_INSETS` keeps it. */
export const MASTER_RULER_INSETS = {
  top: MASTER_INSETS.top + RULER_PX,
  right: 30,
  bottom: MASTER_INSETS.bottom,
  left: 54,
} as const
