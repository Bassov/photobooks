import { POLKA } from "../../demo/library"
import type { StartState } from "../../demo/state"

/** A08: A02 after `Choose a photo folder…`, the folder Trip looked through and no photo found yet: the
 *  button off, `LookingLine` under it. The book opens at the folder's first photo. */
export const name = "Looking for photos"
export const state: StartState = { library: POLKA, looking: "Trip" }
