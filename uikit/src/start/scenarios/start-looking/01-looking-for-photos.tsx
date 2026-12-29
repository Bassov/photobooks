import { POLKA } from "../../demo/library"
import type { StartState } from "../../demo/state"

/** A08: A02 after `Choose a photo folder…`, the folder Trip looked through and no photo found yet: the
 *  button off, `LookingLine` under it. The book opens at the folder's first photo. On the hidden page
 *  `start-looking` (by address only), so the first run's page keeps its seven scenarios. */
export const name = "Looking for photos"
export const state: StartState = { library: POLKA, looking: "Trip" }
