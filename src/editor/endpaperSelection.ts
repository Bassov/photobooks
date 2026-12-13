import { createFlagStore } from './flagStore'

export type EndpaperSide = 'front' | 'back'

/**
 * Which endpaper (kit step 25) is the editor's current selection: the list row
 * shows it on the canvas and the inspector shows its fill. Picking the cover,
 * a spread or a frame leaves it (`setCoverSelected` clears it).
 */
const selected = createFlagStore<EndpaperSide | null>(null)

export const getSelectedEndpaper = selected.get
export const subscribeEndpaperSelection = selected.subscribe
export const setEndpaperSelected = selected.set
