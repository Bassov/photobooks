import type { ReactNode } from 'react'
import { MissingWatch } from './ReviewHost'

/** The missing files' review (Spec rd-prod-w2 §4, §8 P18): the files' check for the editor; the review itself opens
 *  from the tray's link (`ReviewHost`, `useMissingTray`). */
export function reviewSlot(): ReactNode {
  return <MissingWatch />
}
