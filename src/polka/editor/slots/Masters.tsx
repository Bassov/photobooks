import { useSyncExternalStore } from 'react'
import {
  getProjectSessionSnapshot,
  subscribeProjectSession,
} from '../../../editor/projectSession'
import { CarryHost } from '../masters/CarryHost'
import { useMode } from '../state/mode'

/** Above the whole book (Spec rd-prod-w4 §5, §6 P31a, P31b): the Masters row while the mode is Design, its masters
 *  carried onto spreads (`CarryHost`), else none. The row is drawn again for another book, so it opens with that
 *  book's fold. */
export function MastersAbove() {
  const mode = useMode()
  const { bookId } = useSyncExternalStore(
    subscribeProjectSession,
    getProjectSessionSnapshot,
    getProjectSessionSnapshot,
  )
  if (mode !== 'design') return null
  return <CarryHost bookId={bookId} />
}
