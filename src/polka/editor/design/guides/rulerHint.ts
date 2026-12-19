import { useSyncExternalStore } from 'react'
import { createFlagStore } from '../../../../editor/flagStore'

/** The ruler's sentence (the kit's `RULER_HINT`, `DesignDemo.tsx`; Designer parity rd-prod-w3 M339). */
export const RULER_HINT = 'Drag from a ruler to make a guide'

const over = createFlagStore(false)

/** Whether the pointer rests on a ruler that would make a guide, no button down. */
export const setOverRuler = over.set

/** Live: the pointer rests on a ruler (the status line's last sentence). */
export function useOverRuler(): boolean {
  return useSyncExternalStore(over.subscribe, over.get, over.get)
}
