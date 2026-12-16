import { useSyncExternalStore } from 'react'
import {
  getProjectSessionSnapshot,
  subscribeProjectSession,
} from '../../../editor/projectSession'
import { RowHost } from '../masters/RowHost'
import { useMode } from '../state/mode'

/** Above the whole book (Spec rd-prod-w4 §5, §6 P31a): the Masters row while the mode is Design, else none. The row
 *  is drawn again for another book, so it opens with that book's fold. */
export function MastersAbove() {
  const mode = useMode()
  const { bookId } = useSyncExternalStore(
    subscribeProjectSession,
    getProjectSessionSnapshot,
    getProjectSessionSnapshot,
  )
  if (mode !== 'design') return null
  return <RowHost bookId={bookId} />
}
