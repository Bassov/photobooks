import { useSyncExternalStore, type ReactNode } from 'react'
import {
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../../editor/bookStore'
import { Table, type Insets } from '../../kitFrame'
import { useSheetSaid } from '../layouts/useSheet'
import { useView } from '../state/view'
import { spreadBox, TABLE_INSETS } from './place'
import { statusParts, useTableStatus } from './status'

const readTrim = () => getBookStoreSnapshot().book.settings.trim

/** The editor's table (Spec rd-prod-w2 §6 P09b): the kit's `Table` with the status line at its top centre. On a
 *  spread the camera stands on the spread's box: Ctrl + wheel and Ctrl + / − / 0 zoom, Space held or `H` gives the
 *  hand and a drag pans (no Pan button, no Zoom menu, D10.6). Elsewhere the content stands still and fills the
 *  table. `over` floats over the table and does not move with the view. */
export function TableArea({
  children,
  over,
  spread = false,
  insets = TABLE_INSETS,
  statusTop,
  turn,
}: {
  children: ReactNode
  over?: ReactNode
  /** One spread's table whatever the view (wave 4: a master opened from the whole book). */
  spread?: boolean
  /** Room the fit keeps clear (wave 4: the kit's `MASTER_INSETS`). */
  insets?: Insets
  /** The status line's top (the kit's `statusTop`: 34 under Design's rulers, M338); the kit's 12 by default. */
  statusTop?: number
  /** The spread on the table (the kit's `turn`): a new one fits again without a new table. */
  turn?: string | undefined
}) {
  const { view } = useView()
  const trim = useSyncExternalStore(subscribeBookStore, readTrim, readTrim)
  const line = useTableStatus()
  const said = useSheetSaid()
  // the kit's `firstStatus`: a gesture's line, else the Layouts sheet's (M351; its ids below zero, a line of its own)
  const status =
    line === null
      ? said && { id: -said.id, text: said.text }
      : {
          id: line.id,
          out: line.out,
          text: statusParts(line.sentence).map((part, i) =>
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
    <Table
      insets={insets}
      bars={over}
      status={status}
      {...(statusTop === undefined ? {} : { statusTop })}
      turn={turn}
    >
      <div className="po-table-spread" style={spreadBox(trim)}>
        {children}
      </div>
    </Table>
  )
}
