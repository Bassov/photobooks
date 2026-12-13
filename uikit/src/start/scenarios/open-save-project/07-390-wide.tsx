import { POLKA } from "../../demo/library"
import type { StartState } from "../../demo/state"

/** A07 (hand-off 4.5, spec 4.3): A02 in a root 390 × 844, under 760: the bar 52, one print, the h1 by the
 *  narrow clamp. */
export const name = "390 wide"
export const state: StartState = { library: POLKA, root: { w: 390, h: 844 } }
