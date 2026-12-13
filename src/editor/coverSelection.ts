import { setBookSettingsSelected } from './bookSettingsSelection'
import { setEndpaperSelected } from './endpaperSelection'
import { createFlagStore } from './flagStore'

/**
 * Whether the cover (not a spread) is the editor's current selection. Kit step
 * 09: the cover row in the pages list selects it, the canvas shows back ·
 * spine · front and the inspector shows the cover. Picking a spread or a frame
 * leaves it.
 */
const selected = createFlagStore(false)

export const isCoverSelected = selected.get
export const subscribeCoverSelection = selected.subscribe

/** Picking the cover or any other item also leaves Book settings. */
export function setCoverSelected(next: boolean): void {
  setBookSettingsSelected(false)
  setEndpaperSelected(null)
  selected.set(next)
}
