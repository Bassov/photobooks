import { useCropOpener } from '../../photo/cropKeys'
import { PhotoPanel } from '../../photo/PhotoPanel'
import { usePickedFrame } from '../usePicked'

/** A photo or empty frame's Photo section (Spec rd-prod-w3 §11 P28b), and what opens crop on it while it shows:
 *  Enter on the table, a double click on the frame. */
export function Photo() {
  const found = usePickedFrame()
  useCropOpener(found?.spread.id ?? null)
  if (found === null) return null
  return <PhotoPanel spreadId={found.spread.id} frame={found.frame} />
}
