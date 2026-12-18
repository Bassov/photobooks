import {
  editableSpread,
  getSinglePageSide,
  getSpreadSizeMm,
  viewGuides,
  type Book,
} from '../../../../core'
import type { DesignGuide } from '../../../kitDesign'

/** A guide as the layer draws it: the kit's guide (a fraction of the pair's box) and the book's own words. */
export interface ShownGuide extends DesignGuide {
  orientation: 'horizontal' | 'vertical'
  /** Millimetres along its axis from the spread's own top left (the book's `offsetMm`). */
  offsetMm: number
}

/** Where the spread stands in the pair's box (Spec rd-prod-w2 §5: a single page is half of it, on its own side). */
export interface SpreadFrame {
  /** The pair's box in millimetres: two trim widths across, the trim's height. */
  pairMm: { w: number; h: number }
  /** The spread's own size in millimetres (one page or two). */
  spreadMm: { w: number; h: number }
  /** How far the spread's own left edge stands from the pair's (a single first page: the trim's width). */
  shiftMm: number
  /** A two-page spread's page width, or a single page's side: the status line's words. */
  page:
    | { pages: 2; pageWidthMm: number }
    | { pages: 1; side: 'left' | 'right' | null }
}

/** The spread's place in the pair's box, or null when the book has no such spread. */
export function spreadFrame(book: Book, spreadId: string): SpreadFrame | null {
  // a master on its own page: two pages (rd-prod-w4 P32b)
  const found = editableSpread(book, spreadId)
  return found === undefined ? null : frameAt(book, found.index)
}

function frameAt(book: Book, index: number): SpreadFrame {
  const trim = book.settings.trim
  const size = getSpreadSizeMm(book, index)
  const side = getSinglePageSide(index, book.spreads.length)
  return {
    pairMm: { w: trim.widthMm * 2, h: trim.heightMm },
    spreadMm: { w: size.widthMm, h: size.heightMm },
    shiftMm: side === 'right' ? trim.widthMm : 0,
    page:
      size.pageCount === 2
        ? { pages: 2, pageWidthMm: trim.widthMm }
        : { pages: 1, side },
  }
}

/**
 * The guides the spread shows (Spec rd-prod-w3 §8 P24b): its own and its parent's copies (`viewGuides`, layers
 * `spread` and `override`) move unless locked; the parent's own (a master's, Spec §2 until P33) and the book's are
 * drawn locked. Each at its fraction of the pair's box.
 */
export function guideList(book: Book, spreadId: string): ShownGuide[] {
  const found = editableSpread(book, spreadId)
  if (found === undefined) return []
  const { index, spread } = found
  const frame = frameAt(book, index)
  const shown = (
    guide: {
      id: string
      orientation: ShownGuide['orientation']
      offsetMm: number
    },
    locked: boolean,
  ): ShownGuide => {
    const across = guide.orientation === 'horizontal'
    return {
      id: guide.id,
      axis: across ? 'h' : 'v',
      at: across
        ? guide.offsetMm / frame.pairMm.h
        : (guide.offsetMm + frame.shiftMm) / frame.pairMm.w,
      orientation: guide.orientation,
      offsetMm: guide.offsetMm,
      ...(locked ? { locked: true } : {}),
    }
  }
  return [
    ...book.guides.map((g) => shown(g, true)),
    ...viewGuides(book, index, spread).map(({ guide, layer }) =>
      shown(guide, layer === 'parent' || guide.locked === true),
    ),
  ]
}
