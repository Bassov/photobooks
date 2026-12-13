import type { UnsupportedState } from "../../UnsupportedScreen/UnsupportedDemo"

/** C07 (hand-off 4.5's narrow rule): C02 in a root 880 × 900. */
export const name = "Folder access off, 880 wide"
export const state: UnsupportedState = { library: null, reason: "no-api", root: { w: 880, h: 900 } }
