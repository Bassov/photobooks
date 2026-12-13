/** Editor-only "show rulers" flag; never part of the document or exports. Off by default. */

import { createFlagStore } from './flagStore'

const rulers = createFlagStore(false)

export const subscribeRulersVisible = rulers.subscribe
export const getRulersVisible = rulers.get
export const setRulersVisible = rulers.set

export function toggleRulersVisible(): void {
  rulers.set(!rulers.get())
}
