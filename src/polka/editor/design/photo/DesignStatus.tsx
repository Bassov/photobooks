import { StatusLine } from '../../../kit'
import { MOVING } from '../../state/photoMoving'
import { PLACING, REPLACING, useDesignSentence } from './designStatus'
import { ONLY_ONE_LAYOUT, useLayoutNote } from './layoutNote'

/**
 * Design's status line (Designer parity rd-prod-w3 M306, M308, M319): the kit's `StatusLine` at the table's top
 * centre (`pk-table-status`, as `CarryStatus` stands) while crop is on or a frame waits for its photo from the tray;
 * otherwise, for a while after `Shift ]` / `Shift [`, the layout that came, or that only one fits (M331). Put in the
 * table's `over`.
 */
export function DesignStatus() {
  const sentence = useDesignSentence()
  const note = useLayoutNote()
  if (sentence === null) {
    // M319: a lasting sentence stands before the layout's note, as the kit's `pick.status ?? crop.status ?? lay…`
    if (note === null) return null
    return (
      <StatusLine
        key={`layout-${String(note.id)}`}
        className={note.out ? 'pk-table-status is-out' : 'pk-table-status'}
      >
        {note.only ? (
          ONLY_ONE_LAYOUT
        ) : (
          <>
            {`Layout ${String(note.position)} of ${String(note.total)}, `}
            <b>{note.name}</b>
          </>
        )}
      </StatusLine>
    )
  }
  if (sentence === 'moving') {
    return (
      <StatusLine key={sentence} className="pk-table-status">
        {MOVING}
      </StatusLine>
    )
  }
  const [before, key, after] = sentence === 'placing' ? PLACING : REPLACING
  return (
    <StatusLine key={sentence} className="pk-table-status">
      {before}
      <b>{key}</b>
      {after}
    </StatusLine>
  )
}
