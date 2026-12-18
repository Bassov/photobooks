import { StatusLine } from '../../kit'
import { MOVING, usePhotoMoving } from '../state/photoMoving'

/**
 * Arrange's status line while the picked photo moves inside its frame (Designer parity rd-prod-w2 M314): the kit's
 * `StatusLine` at the table's top centre (`pk-table-status`, as Design's `DesignStatus` says it for crop), from the
 * gesture's first move until the pointer is let go. Put in Arrange's table `over`.
 */
export function ArrangeStatus() {
  if (!usePhotoMoving()) return null
  return <StatusLine className="pk-table-status">{MOVING}</StatusLine>
}
