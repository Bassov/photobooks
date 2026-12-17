import { useSyncExternalStore, type ReactNode } from 'react'
import {
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../../editor/bookStore'
import { FIT_BOTTOM_PX, FIT_SIDE_PX, FIT_TOP_PX } from '../../../editor/camera'
import { Table, type Insets } from '../../kitFrame'
import { useView } from '../state/view'
import { spreadBox } from './place'
import { statusParts, useTableStatus } from './status'

/** Room the fit keeps clear: today's camera (`camera.ts`). */
const INSETS: Insets = {
  top: FIT_TOP_PX,
  right: FIT_SIDE_PX,
  bottom: FIT_BOTTOM_PX,
  left: FIT_SIDE_PX,
}

const readTrim = () => getBookStoreSnapshot().book.settings.trim

/** The editor's table (Spec rd-prod-w2 §6 P09b): the kit's `Table` with the status line at its top centre. On a
 *  spread the camera stands on the spread's box: Ctrl + wheel and Ctrl + / − / 0 zoom, Space held or `H` gives the
 *  hand and a drag pans (no Pan button, no Zoom menu, D10.6). Elsewhere the content stands still and fills the
 *  table. `over` floats over the table and does not move with the view. */
export function TableArea({
  children,
  over,
  spread = false,
  insets = INSETS,
}: {
  children: ReactNode
  over?: ReactNode
  /** One spread's table whatever the view (wave 4: a master opened from the whole book). */
  spread?: boolean
  /** Room the fit keeps clear (wave 4: the kit's `MASTER_INSETS`). */
  insets?: Insets
}) {
  const { view } = useView()
  const trim = useSyncExternalStore(subscribeBookStore, readTrim, readTrim)
  const sentence = useTableStatus()
  const status =
    sentence === null
      ? null
      : {
          text: statusParts(sentence).map((part, i) =>
            part.live ? <b key={i}>{part.text}</b> : part.text,
          ),
        }
  if (view !== 'spread' && !spread) {
    return (
      <Table insets={insets} camera={false} bars={over} status={status}>
        {children}
      </Table>
    )
  }
  return (
    <Table insets={insets} bars={over} status={status}>
      <div className="po-table-spread" style={spreadBox(trim)}>
        {children}
      </div>
    </Table>
  )
}
