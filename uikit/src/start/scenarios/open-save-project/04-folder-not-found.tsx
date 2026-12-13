import { POLKA } from "../../demo/library"
import type { StartState } from "../../demo/state"

/** A04 (hand-off 4.6, state `missing`): the library folder is not found (a drive is not connected). The
 *  screen of A03 with other words. */
export const name = "Folder not found"
export const state: StartState = { library: POLKA, access: "missing" }
