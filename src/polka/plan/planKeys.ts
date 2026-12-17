import { getSinglePageSide } from '../../core/geometry/spreadSize'
import { pageLabel } from '../../core/pages'
import { dispatchBookOp, getSpreadIdsSnapshot } from '../../editor/bookStore'
import { altArrowTarget } from '../../editor/spreadReorder'

/** `Pages 2–3`, or `Page 1` for a single page. */
export function pagesWords(label: string): string {
  return label.includes('–') ? `Pages ${label}` : `Page ${label}`
}

/**
 * Alt ↑ (-1) and Alt ↓ (1) on the whole book's spread at `index` (the kit's
 * `useBookKeys`, Spec rd-prod-w2 §7): the spread moves one place by
 * `altArrowTarget` through `moveSpread`. The status line's sentence comes
 * back, the pages as they were (`Pages 7–8 moved before 5–6`); null when it
 * cannot move: the book's first or last spread, or a single first or last
 * page as the spread moved or as its place (the ends keep their places,
 * rd-prod-w2-1 §3.6; the kit says why).
 */
export function moveBy(index: number, by: -1 | 1): string | null {
  const ids = getSpreadIdsSnapshot()
  const count = ids.length
  const to = altArrowTarget(
    by === -1 ? 'ArrowUp' : 'ArrowDown',
    true,
    index,
    count,
  )
  const spreadId = ids[index]
  if (
    to === null ||
    spreadId === undefined ||
    getSinglePageSide(index, count) !== null ||
    getSinglePageSide(to, count) !== null
  ) {
    return null
  }
  dispatchBookOp({ type: 'moveSpread', spreadId, toIndex: to })
  const where = by === -1 ? 'before' : 'after'
  return `${pagesWords(pageLabel(index, count))} moved ${where} ${pageLabel(to, count)}`
}
