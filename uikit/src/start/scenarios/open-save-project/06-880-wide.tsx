import type { StartState } from "../../demo/state"

/** A06 (hand-off 4.5, spec 4.3): A01 in a root 880 × 900, under 1000: the book on top, the words under it. */
export const name = "880 wide"
export const state: StartState = { library: null, root: { w: 880, h: 900 } }
