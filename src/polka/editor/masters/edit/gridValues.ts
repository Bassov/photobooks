import {
  effectiveGrid,
  GRID_FIELDS,
  parentAsSpread,
  parentLetter,
  type Book,
  type BookOp,
  type ParentSpread,
} from '../../../../core'
import { GRID_RANGES, type DesignGrid, type GridKey } from '../../../kitDesign'
import {
  designGrid,
  gridNumbers,
  valueOp,
  type SpreadGridPanel,
} from '../../design/grid/gridValues'

/** A master's Grid as its panel shows it: P24a's Spread panel model on the master's id, and the kit's grid. */
export interface MasterGrid {
  parent: ParentSpread
  panel: SpreadGridPanel
  grid: DesignGrid
}

const MARGINS = ['top', 'bottom', 'inside', 'outside'] as const

/**
 * The master's grid: the book's with the master's own fields over it. The panel names the master's own letter, so
 * P24a's writes (`valueOp`, `sameOp`) send `setSpreadGrid` on the master's id, as the old `MasterSection` does; the
 * engine passes it to every spread that takes the master and holds no such field of its own. Null: no such master.
 */
export function masterGrid(book: Book, parentId: string): MasterGrid | null {
  const parent = book.parents?.find((p) => p.id === parentId)
  if (parent === undefined) return null
  const { values, source } = effectiveGrid(book, parentAsSpread(parent))
  return {
    parent,
    panel: {
      spreadId: parentId,
      master: parentLetter(book, parent),
      source: 'custom',
      values: gridNumbers(values),
      differs: new Set(),
      own: new Set(GRID_FIELDS.filter((f) => source[f] === 'spread')),
      equalMargins: MARGINS.every((m) => values[m] === values.top),
      background: -1,
    },
    grid: designGrid(values),
  }
}

/** A typed number: one step on the master (four margins with `Same on all sides`); outside the kit's range the
 *  field shows its wrong state and nothing is stored. */
export function gridOp(
  panel: SpreadGridPanel,
  key: GridKey,
  value: number,
  same: boolean,
): BookOp | null {
  const { min, max } = GRID_RANGES[key]
  if (!(value >= min && value <= max)) return null
  return valueOp(panel, key, value, same)
}

/** `Same on all sides` as it reads: on when the four margins are one number, unless switched off this session. */
export function sameShown(panel: SpreadGridPanel, heldOff: boolean): boolean {
  return panel.equalMargins && !heldOff
}
