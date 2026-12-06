import { POLKA } from "../../demo/library"
import type { StartState } from "../../demo/state"

/** A05 (spec rd-start 5, hand-off 4.4): A02 with a folder carried over the window: the frame shown, the
 *  empty book lifted. Studio `01f` on the first run. */
export const name = "Drop a folder"
export const state: StartState = { library: POLKA, drop: true }
