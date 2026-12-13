import { POLKA } from "../../demo/library"
import type { StartState } from "../../demo/state"

/** A03 (Studio `01-start-allow`): a later visit; Chrome has dropped its permission for the library folder.
 *  One button brings the books back. */
export const name = "Chrome asks again"
export const state: StartState = { library: POLKA, access: "ask" }
