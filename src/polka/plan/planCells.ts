import { sideOf } from '../editor/paper/usePaper'
import type { PlanProps } from '../kitBook'
import type { Book } from '../../core/schema'
import { planCells, type PlanSpreadCell } from './planModel'

/** A cell as the kit's `Plan` takes it. */
type KitPlanCell = PlanProps['cells'][number]

/** The kit's cells of the book store's `book` (P11a's `planCells`, in its order); `problemRevision` as theirs. */
export type KitCells = (
  book: Book,
  problemRevision: string,
) => readonly KitPlanCell[]

const COVER: KitPlanCell = {
  key: -1,
  kind: 'cover',
  label: 'Cover',
  pages: 1,
  side: 'right',
}
const FRONT: KitPlanCell = {
  key: -2,
  kind: 'endpaper',
  label: 'Endpaper',
  pages: 2,
}
const BACK: KitPlanCell = {
  key: -3,
  kind: 'endpaper',
  label: 'Endpaper',
  pages: 2,
}

/** The same values: `pages` and `side` follow the label (both come from the spread's place in the book). */
function same(a: KitPlanCell, b: KitPlanCell): boolean {
  return a.label === b.label && a.empty === b.empty && a.missing === b.missing
}

/**
 * The kit's cells over P11a's (Spec rd-prod-w2 §7): a spread keeps one number
 * key while it is in the book (the kit's focus, menu and close-up follow it),
 * and its cell object while its values hold, so the kit's memoized cell is
 * not drawn again. Page 1 is a single page on the right, the last page on the
 * left.
 */
export function createKitCells(): KitCells {
  const keys = new Map<string, number>()
  const held = new Map<string, KitPlanCell>()

  const keyOf = (spreadId: string): number => {
    const had = keys.get(spreadId)
    if (had !== undefined) {
      return had
    }
    const key = keys.size
    keys.set(spreadId, key)
    return key
  }

  const spreadCell = (cell: PlanSpreadCell, count: number): KitPlanCell => {
    const side = sideOf(cell.index, count)
    const next: KitPlanCell = {
      key: keyOf(cell.spreadId),
      kind: 'spread',
      label: cell.label,
      pages: side === undefined ? 2 : 1,
      ...(side === undefined ? {} : { side }),
      empty: cell.empty,
      missing: cell.missing,
    }
    const had = held.get(cell.spreadId)
    if (had !== undefined && same(had, next)) {
      return had
    }
    held.set(cell.spreadId, next)
    return next
  }

  return (book, problemRevision) => {
    const count = book.spreads.length
    return planCells(problemRevision).map((cell) => {
      if (cell.kind === 'spread') {
        return spreadCell(cell, count)
      }
      if (cell.kind === 'cover') {
        return COVER
      }
      return cell.side === 'front' ? FRONT : BACK
    })
  }
}
