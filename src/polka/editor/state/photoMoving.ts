import { useSyncExternalStore } from 'react'
import { createFlagStore } from '../../../editor/flagStore'

/** A photo moves inside its frame (Designer parity M306 crop in Design, M314 Arrange; the kit's `MOVING`). */
export const MOVING =
  'The photo moves inside its frame. Drag a corner to size it'

/** A picked photo is being moved inside its frame in Arrange: a drag on it, or a corner held and dragged. */
const store = createFlagStore(false)

/** The picked photo's gesture moves it (true) or ends (false). */
export const setPhotoMoving = store.set

export function usePhotoMoving(): boolean {
  return useSyncExternalStore(store.subscribe, store.get, store.get)
}
