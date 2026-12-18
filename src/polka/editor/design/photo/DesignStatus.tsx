import { StatusLine } from '../../../kit'
import { MOVING } from '../../state/photoMoving'
import { PLACING, REPLACING, useDesignSentence } from './designStatus'

/**
 * Design's lasting sentence on the table's status line (Designer parity rd-prod-w3 M306, M308): the kit's
 * `StatusLine` at the table's top centre (`pk-table-status`, as `CarryStatus` stands) while crop is on or a frame
 * waits for its photo from the tray. Put in the table's `over`.
 */
export function DesignStatus() {
  const sentence = useDesignSentence()
  if (sentence === null) return null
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
