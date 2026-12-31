/** A grid of same-size cells in a vertical scrollport. */
export interface PlanWindowInput {
  /** Cells in the plan. */
  readonly count: number
  /** Cells per row (at least 1). */
  readonly columns: number
  /** A row's height in px. */
  readonly rowPx: number
  /** The gap between two rows in px. */
  readonly gapPx: number
  /** The scrollport's scrollTop, measured from the grid's top. */
  readonly scrollTop: number
  /** The scrollport's height in px. */
  readonly viewportPx: number
}

/**
 * Which cells are drawn: rows `[firstRow, endRow)`, i.e. cells
 * `[start, end)`. Every other cell is a box of the same size, so the grid
 * keeps `rows` rows of `rowPx` with `gapPx` between them.
 */
export interface PlanWindow {
  readonly rows: number
  readonly firstRow: number
  readonly endRow: number
  readonly start: number
  readonly end: number
}

const EMPTY: PlanWindow = { rows: 0, firstRow: 0, endRow: 0, start: 0, end: 0 }

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/**
 * The cells whose pictures are made ready ahead (book-pictures-stay): the drawn cells `[start, end)` and as many again
 * on each side, clamped to `[0, count)`. Nothing is drawn there; their thumbs are read (or made) before they come
 * into view.
 */
export function warmRange(
  drawn: { readonly start: number; readonly end: number },
  count: number,
): { start: number; end: number } {
  const span = Math.max(0, drawn.end - drawn.start)
  return {
    start: Math.max(0, drawn.start - span),
    end: Math.min(Math.max(0, count), drawn.end + span),
  }
}

/**
 * The rows that meet `[scrollTop, scrollTop + viewportPx)`, plus one row
 * above and one below, clamped to the grid.
 */
export function planWindow(input: PlanWindowInput): PlanWindow {
  const count = Math.max(0, Math.floor(finiteOr(input.count, 0)))
  const columns = Math.max(1, Math.floor(finiteOr(input.columns, 1)))
  const rowPx = finiteOr(input.rowPx, 0)
  if (rowPx <= 0) {
    return EMPTY
  }
  const stride = rowPx + Math.max(0, finiteOr(input.gapPx, 0))
  const rows = Math.ceil(count / columns)
  const top = Math.max(0, finiteOr(input.scrollTop, 0))
  const bottom = top + Math.max(0, finiteOr(input.viewportPx, 0))
  // Row r is visible when r·stride < bottom and r·stride + rowPx > top.
  const firstVisible = clamp(Math.floor((top - rowPx) / stride) + 1, 0, rows)
  const endVisible = clamp(Math.ceil(bottom / stride), firstVisible, rows)
  const firstRow = Math.max(0, firstVisible - 1)
  const endRow = Math.min(rows, endVisible + 1)
  return {
    rows,
    firstRow,
    endRow,
    start: firstRow * columns,
    end: Math.min(count, endRow * columns),
  }
}
