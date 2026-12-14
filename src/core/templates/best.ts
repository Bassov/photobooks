import type { Book } from '../schema'
import { getSpreadPageCount } from '../geometry/spreadSize'
import { slotAspect, templateSlotAspects, type AspectClass } from './aspect'
import { customLayoutRects, type SavedTemplate } from './custom'
import {
  CONTACT_MAX_COLS,
  CONTACT_MAX_ROWS,
  contactSheetId,
  type TemplateId,
} from './types'

const CANDIDATES: TemplateId[] = [
  'two-portraits',
  'landscape-two-portraits',
  'full-bleed',
  'one-per-page',
  '2-up',
  '4-grid',
]

function smallestContactSheet(perPage: number): TemplateId {
  let best = { cols: CONTACT_MAX_COLS, rows: CONTACT_MAX_ROWS }
  let bestCells = Infinity
  for (let rows = 1; rows <= CONTACT_MAX_ROWS; rows += 1) {
    for (let cols = 1; cols <= CONTACT_MAX_COLS; cols += 1) {
      const cells = cols * rows
      if (cells >= perPage && cells < bestCells) {
        best = { cols, rows }
        bestCells = cells
      }
    }
  }
  return contactSheetId(best.cols, best.rows)
}

/** A catalog template or one of the user's saved layouts. */
export type Layout = TemplateId | SavedTemplate

/** A layout's id; a saved layout's is its own `user-…` id. */
export function layoutId(layout: Layout): string {
  return typeof layout === 'string' ? layout : layout.id
}

interface Candidate {
  layout: Layout
  slots: readonly AspectClass[]
}

/**
 * Layouts with room for `photos`, best fit first: fewest orientation
 * mismatches, then fewest empty slots. Builtins come first, then `saved`
 * layouts of this spread's page count in save order; an equal score keeps
 * candidate order. Empty when no layout has room.
 */
export function rankLayouts(
  book: Book,
  spreadIndex: number,
  photos: readonly AspectClass[],
  saved: readonly SavedTemplate[],
): Layout[] {
  const pages = getSpreadPageCount(spreadIndex, book.spreads.length)
  const builtins = [
    ...CANDIDATES,
    smallestContactSheet(Math.ceil(photos.length / pages)),
  ]
  const candidates: Candidate[] = [
    ...builtins.map((id) => ({
      layout: id,
      slots: templateSlotAspects(id, book, spreadIndex),
    })),
    ...saved
      .filter((template) => template.pages === pages)
      .map((template) => ({
        layout: template,
        slots: customLayoutRects(book, spreadIndex, template.slots).map(
          slotAspect,
        ),
      })),
  ]
  const scored = candidates
    .filter(({ slots }) => slots.length >= photos.length)
    .map(({ layout, slots }) => {
      let mismatches = 0
      photos.forEach((photo, index) => {
        const slot = slots[index]
        if (slot !== photo && slot !== 'square' && photo !== 'square') {
          mismatches += 1
        }
      })
      return { layout, mismatches, spare: slots.length - photos.length }
    })
  // Array sort is stable: a tie keeps candidate order.
  scored.sort((a, b) => a.mismatches - b.mismatches || a.spare - b.spare)
  return scored.map(({ layout }) => layout)
}

/**
 * Pure best-fit layout for photos in order, by count then orientation: the
 * first of `rankLayouts`. No photos give `one-per-page`; more photos than any
 * layout holds give the largest contact sheet.
 */
export function bestLayout(
  book: Book,
  spreadIndex: number,
  photos: readonly AspectClass[],
  saved: readonly SavedTemplate[],
): Layout {
  if (photos.length === 0) {
    return 'one-per-page'
  }
  return (
    rankLayouts(book, spreadIndex, photos, saved)[0] ??
    contactSheetId(CONTACT_MAX_COLS, CONTACT_MAX_ROWS)
  )
}

/** Id of the best-fit layout; a saved layout's is its own `user-…` id. */
export function bestTemplateId(
  book: Book,
  spreadIndex: number,
  photos: readonly AspectClass[],
  saved: readonly SavedTemplate[],
): string {
  return layoutId(bestLayout(book, spreadIndex, photos, saved))
}
