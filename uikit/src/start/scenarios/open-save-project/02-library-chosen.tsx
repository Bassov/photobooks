import { POLKA } from "../../demo/library"
import type { StartState } from "../../demo/state"

/** A02 (Studio `01-start-library`): the library is chosen, there is no book yet. Also where the last
 *  removed book leaves the screen. */
export const name = "Library chosen"
export const state: StartState = { library: POLKA }
