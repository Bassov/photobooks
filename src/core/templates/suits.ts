import type { Book } from '../schema'
import { getSpreadSizeMm } from '../geometry/spreadSize'
import type { RectMm } from '../geometry/types'
import type { AspectClass } from './aspect'
import { bestLayout, rankLayouts, type Layout } from './best'
import { generateTemplateFrames } from './catalog'
import { customLayoutRects, type SavedTemplate } from './custom'

/** Two layouts are one when every slot edge is this close, in spread size. */
const SAME_SLOT_FRACTION = 0.01

function layoutRects(
  book: Book,
  spreadIndex: number,
  layout: Layout,
): RectMm[] {
  return typeof layout === 'string'
    ? generateTemplateFrames(layout, book, spreadIndex).map(
        (frame) => frame.rect,
      )
    : customLayoutRects(book, spreadIndex, layout.slots)
}

function sameRect(a: RectMm, b: RectMm, dx: number, dy: number): boolean {
  return (
    Math.abs(a.x - b.x) <= dx &&
    Math.abs(a.y - b.y) <= dy &&
    Math.abs(a.width - b.width) <= dx &&
    Math.abs(a.height - b.height) <= dy
  )
}

/** Same slots in any order, each matched once. */
function sameGeometry(
  a: readonly RectMm[],
  b: readonly RectMm[],
  dx: number,
  dy: number,
): boolean {
  if (a.length !== b.length) {
    return false
  }
  const left = [...b]
  return a.every((rect) => {
    const match = left.findIndex((other) => sameRect(rect, other, dx, dy))
    if (match < 0) {
      return false
    }
    left.splice(match, 1)
    return true
  })
}

/**
 * Layouts that suit `photos` on spread `spreadIndex`, best fit first (the
 * ranking of `bestLayout`, so `bestLayout` leads). A layout with the same
 * slots as a better one, within 1 % of the spread, is left out. No photos,
 * or more than any layout holds, give `bestLayout` alone.
 */
export function layoutsThatSuit(
  book: Book,
  spreadIndex: number,
  photos: readonly AspectClass[],
  saved: readonly SavedTemplate[],
): Layout[] {
  const ranked =
    photos.length === 0 ? [] : rankLayouts(book, spreadIndex, photos, saved)
  if (ranked.length === 0) {
    return [bestLayout(book, spreadIndex, photos, saved)]
  }
  const { widthMm, heightMm } = getSpreadSizeMm(book, spreadIndex)
  const dx = widthMm * SAME_SLOT_FRACTION
  const dy = heightMm * SAME_SLOT_FRACTION
  const kept: { layout: Layout; rects: RectMm[] }[] = []
  for (const layout of ranked) {
    const rects = layoutRects(book, spreadIndex, layout)
    if (!kept.some((other) => sameGeometry(other.rects, rects, dx, dy))) {
      kept.push({ layout, rects })
    }
  }
  return kept.map(({ layout }) => layout)
}
