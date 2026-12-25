/** Where the whole book's spread papers stand: a pair's width and the grid's cells drawn. */
export interface PaperPlace {
  /** A pair's width in px (0 until measured). */
  width: number
  /** Grid cells `[start, end)` whose papers are drawn. */
  start: number
  end: number
}

/** The place the host measured last, read by each cell's paper; a new place only when a value changes. */
export interface PlaceStore {
  get: () => PaperPlace
  set: (next: PaperPlace) => void
  subscribe: (fn: () => void) => () => void
}

export function createPlaceStore(): PlaceStore {
  let place: PaperPlace = { width: 0, start: 0, end: 0 }
  const listeners = new Set<() => void>()
  return {
    get: () => place,
    set: (next) => {
      if (
        next.width === place.width &&
        next.start === place.start &&
        next.end === place.end
      ) {
        return
      }
      place = next
      for (const fn of listeners) fn()
    },
    subscribe: (fn) => {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },
  }
}

/** The kit cell's shape from the book's trim (mm): a spread's and a page's width to height, as the kit's
 *  `--pk-pair-aspect` / `--pk-page-aspect` (`FlatplanCell.css`), so every cell is drawn in the book's shape. */
export function shapeOf(trim: {
  widthMm: number
  heightMm: number
}): Record<'--pk-pair-aspect' | '--pk-page-aspect', string> {
  return {
    '--pk-pair-aspect': `${String(2 * trim.widthMm)} / ${String(trim.heightMm)}`,
    '--pk-page-aspect': `${String(trim.widthMm)} / ${String(trim.heightMm)}`,
  }
}

/** Whether grid cell `at` draws its paper: measured, and in the window. */
export const drawsAt = (place: PaperPlace, at: number): boolean =>
  place.width > 0 && at >= place.start && at < place.end

/** The grid's column count from its computed `grid-template-columns` (one at least). */
export const columnCount = (template: string): number =>
  Math.max(1, template.split(' ').filter(Boolean).length)

/** The grid's row gap in px from its computed `row-gap` (`normal` is 0). */
export const gapPx = (rowGap: string): number => Number.parseFloat(rowGap) || 0
