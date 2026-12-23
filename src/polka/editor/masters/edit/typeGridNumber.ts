import {
  dispatchBookOp,
  getLayoutBookSnapshot,
} from '../../../../editor/bookStore'
import type { GridKey } from '../../../kitDesign'
import { sameShown } from '../../design/grid/gridValues'
import { gridOp, masterGrid } from './gridValues'

/** A number typed in the master's Grid: one step on the master read from the store at the time of typing (with
 *  `Same on all sides` shown unless `heldOff`, a margin sets all four). Out of range, or the master gone, stores
 *  nothing. */
export function typeGridNumber(
  parentId: string,
  key: GridKey,
  value: number,
  heldOff: boolean,
): void {
  const grid = masterGrid(getLayoutBookSnapshot(), parentId)
  if (grid === null) return
  const op = gridOp(grid.panel, key, value, sameShown(grid.panel, heldOff))
  if (op !== null) dispatchBookOp(op)
}
