/** Editor-only "show guides" flag; never part of the document or exports. On by default. */

import { createFlagStore } from './flagStore'

const guides = createFlagStore(true)

export const subscribeGuidesVisible = guides.subscribe
export const getGuidesVisible = guides.get
export const setGuidesVisible = guides.set

export function toggleGuidesVisible(): void {
  guides.set(!guides.get())
}
