import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { ToastQueue } from "../../ui/ToastRegion/ToastRegion"
import type { SampleBook, Spread } from "./book"
import { layoutById } from "./layouts"
import { clearOfText, relaid } from "./paper"
import { customOf, goneWords } from "./custom"
import { fittingFor, suiting } from "./useLayouts"

/* The whole book's operations on its spreads (Designer spec rd-book 7 B3; hand-off 4.7): add a spread after one,
   duplicate one, delete one with Undo, Shuffle one; a book takes 2 to 120 pages. Pure functions over the book's
   cells (each spread with a key that stays with it while the pages are numbered again), and the demo's hook. */

/** A book takes up to 120 pages (hand-off 4.7). */
export const MAX_PAGES = 120
export const TOO_MANY = "A book takes up to 120 pages."
export const LAST_SPREAD = "A book needs at least one spread."

/** A spread of the book with the key it keeps from the first render on (the start's spreads are keyed 0, 1, …). */
export interface BookCell {
  key: number
  spread: Spread
}

export interface BookCells {
  cells: readonly BookCell[]
  /** The next key a new spread takes. */
  next: number
}

export const cellsOf = (book: SampleBook): BookCells => ({
  cells: book.spreads.map((spread, key) => ({ key, spread })),
  next: book.spreads.length,
})

const pagesOf = (i: number) => `${String(i * 2 + 1)}–${String(i * 2 + 2)}`

/** The book with its spreads in the cells' order, the pages numbered again from 1–2. */
export function bookFrom(base: SampleBook, state: BookCells): SampleBook {
  return {
    ...base,
    pages: state.cells.length * 2,
    spreads: state.cells.map((c, i) => ({ ...c.spread, pages: pagesOf(i) })),
  }
}

/** The book with the grounds the Layouts sheet's Background set, by the spreads' keys (in the cells' order): a colour,
 *  or `null` for none (the kit's paper); a spread not in `grounds` keeps its own. */
export function withGrounds(book: SampleBook, keys: readonly number[], grounds: ReadonlyMap<number, string | null>): SampleBook {
  if (grounds.size === 0) return book
  return {
    ...book,
    spreads: book.spreads.map((s, i) => {
      const to = grounds.get(keys[i] ?? -1)
      if (to === undefined) return s
      const { ground: _own, ...rest } = s
      return to === null ? rest : { ...rest, ground: to }
    }),
  }
}

/** What an operation gives: the cells after it, or the toast that says why nothing changed. */
export type OpResult = { ok: true; state: BookCells } | { ok: false; refusal: string }

const insert = (state: BookCells, at: number, spread: Spread): OpResult =>
  (state.cells.length + 1) * 2 > MAX_PAGES
    ? { ok: false, refusal: TOO_MANY }
    : {
        ok: true,
        state: {
          cells: [...state.cells.slice(0, at), { key: state.next, spread }, ...state.cells.slice(at)],
          next: state.next + 1,
        },
      }

/** A new spread after `index`: one empty frame a page (the engine's `addSpread`, `fit|fit`), so `2 empty`. */
export const addAfter = (state: BookCells, index: number): OpResult =>
  insert(state, index + 1, { pages: "", layout: layoutById("one-per-page"), photos: [null, null] })

/** A copy of `spread` (as shown, its layout and photos) after `index` (Designer spec rd-book 4.7). */
export const duplicateAt = (state: BookCells, index: number, spread: Spread): OpResult =>
  insert(state, index + 1, spread)

/** The spread at `index` leaves; the last one cannot (hand-off 4.7). */
export function removeAt(state: BookCells, index: number): OpResult {
  if (state.cells.length <= 1) return { ok: false, refusal: LAST_SPREAD }
  return { ok: true, state: { ...state, cells: state.cells.filter((_, i) => i !== index) } }
}

/** A new spread at `index` (photos dropped into a gap of the whole book; rd-book B6). */
export const insertAt = (state: BookCells, index: number, spread: Spread): OpResult => insert(state, index, spread)

/** The spread at `index` as `spread` (photos joined it on a white page; rd-book B6). */
export const changeAt = (state: BookCells, index: number, spread: Spread): BookCells => ({
  ...state,
  cells: state.cells.map((c, i) => (i === index ? { ...c, spread } : c)),
})

/** `cell` back at `index` (Undo of a delete). */
export const restoreAt = (state: BookCells, index: number, cell: BookCell): BookCells => ({
  ...state,
  cells: [...state.cells.slice(0, index), cell, ...state.cells.slice(index)],
})

/** One place earlier (-1) or later (1): Alt ↑, Alt ↓ (Designer spec rd-book 4.7). The status line's sentence comes
 *  with it, the pages as they were (`Pages 7–8 moved before 5–6`); null at the book's ends (the cover and the back
 *  cover do not move). */
export function moveBy(state: BookCells, index: number, by: -1 | 1): { state: BookCells; said: string } | null {
  const to = index + by
  const cell = state.cells[index]
  const other = state.cells[to]
  if (!cell || !other) return null
  const cells = [...state.cells]
  cells[to] = cell
  cells[index] = other
  const where = by < 0 ? "before" : "after"
  return { state: { ...state, cells }, said: `Pages ${pagesOf(index)} moved ${where} ${pagesOf(to)}` }
}

/** The spread at `index` carried into gap `at` of the whole book (rd-book B7; `at` as `gapAt`'s: the place a new
 *  spread there would take, 0 to the spreads' count). The toast's sentence comes with it, the pages as they were
 *  (`Pages 19–20 moved before 11–12`; `after` the last one at the book's end); null for the gaps beside its own place,
 *  where nothing would change. */
export function moveTo(state: BookCells, index: number, at: number): { state: BookCells; said: string } | null {
  const cell = state.cells[index]
  if (!cell || at === index || at === index + 1 || at < 0 || at > state.cells.length) return null
  const cells = state.cells.filter((_, i) => i !== index)
  const to = at > index ? at - 1 : at
  cells.splice(to, 0, cell)
  const end = at === state.cells.length
  const said = end
    ? `Pages ${pagesOf(index)} moved after ${pagesOf(at - 1)}`
    : `Pages ${pagesOf(index)} moved before ${pagesOf(at)}`
  return { state: { ...state, cells }, said }
}

/** The next layout that suits the spread's photos (Shuffle, hand-off 4.6); the photos fill its frames in order.
 *  A spread with an arrangement of its own takes the first layout that suits its photos (rd-book-1 2.6); with none
 *  that suits it stays as it is. */
export function shuffled(spread: Spread): Spread {
  const photos = spread.photos.filter((p) => p !== null)
  const own = customOf(spread) !== null
  const fitting = own ? suiting(photos.length) : fittingFor(spread.layout)
  if (fitting.length === 0) return spread
  const at = own ? -1 : fitting.findIndex((l) => l.id === spread.layout.id)
  // its frames stay clear of the spread's text frames
  const layout = clearOfText(fitting[(at + 1) % fitting.length] ?? spread.layout, spread.made)
  // what Design made keeps its text and the master's items; the frames are the new layout's, level (rd-demo-1 2)
  const made = spread.made ? relaid(spread.made, layout.frames.length) : undefined
  return { ...spread, layout, photos: layout.frames.map((_, k) => photos[k] ?? null), ...(made ? { made } : {}) }
}

/** The key of the toast that says a layout took the place of a spread's own arrangement (rd-book-1 2.4, 2.6). */
export const LAYOUT_GONE = "layout-gone"

/** Shuffle on the whole book's cell at `index`: the cells after it, and the toast's words when a layout took the
 *  place of the spread's own arrangement (rd-book-1 2.6: `Pages 7–8 use Hero + grid. …`), else null. */
export function shuffleAt(state: BookCells, index: number): { state: BookCells; gone: string | null } {
  const cell = state.cells[index]
  if (!cell) return { state, gone: null }
  const spread = shuffled(cell.spread)
  const own = customOf(cell.spread) !== null && spread !== cell.spread
  return { state: changeAt(state, index, spread), gone: own ? goneWords(pagesOf(index), spread.layout) : null }
}

/** The toast after a delete: the photos of the spread go back to the tray. */
export function deletedText(spread: Spread): string {
  const n = spread.photos.filter((p) => p !== null).length
  if (n === 0) return "Spread deleted."
  if (n === 1) return "Spread deleted. Its photo is back in the tray."
  return `Spread deleted. Its ${String(n)} photos are back in the tray.`
}

/** An operation a scenario starts with (WB05 a spread added, WB07 one deleted). */
export interface BookOpStart {
  kind: "add" | "delete"
  at: number
}

/** The demo's book under the operations: the cells, the book they make, and the operations, each refusal and each
 *  delete told by a toast in `queue` (the delete's with `Undo`, which puts the spread back in its place). */
export function useBookOps(base: SampleBook, queue: ToastQueue, op: BookOpStart | undefined) {
  const [state, setState] = useState(() => cellsOf(base))
  // the cells as of the last operation: a toast's Undo runs after later operations
  const latest = useRef(state)
  const apply = useCallback(
    (result: OpResult) => {
      if (!result.ok) {
        queue.add({ text: result.refusal })
        return false
      }
      latest.current = result.state
      setState(result.state)
      return true
    },
    [queue],
  )
  const add = useCallback((index: number) => apply(addAfter(latest.current, index)), [apply])
  const duplicate = useCallback(
    (index: number, spread: Spread) => apply(duplicateAt(latest.current, index, spread)),
    [apply],
  )
  const remove = useCallback(
    (index: number, shown: Spread) => {
      const cell = latest.current.cells[index]
      if (!cell || !apply(removeAt(latest.current, index))) return
      queue.add({
        text: deletedText(shown),
        action: {
          label: "Undo",
          onAction: () => {
            const now = latest.current
            const back = restoreAt(now, Math.min(index, now.cells.length), cell)
            latest.current = back
            setState(back)
          },
        },
      })
    },
    [apply, queue],
  )
  /** A change told by a toast whose `Undo` puts the cells back as they were before it (rd-book B6's drops). */
  const withUndo = useCallback(
    (result: OpResult, text: string, key?: string) => {
      const before = latest.current
      if (!apply(result)) return false
      queue.add({
        ...(key ? { key } : {}),
        text,
        action: {
          label: "Undo",
          onAction: () => {
            latest.current = before
            setState(before)
          },
        },
      })
      return true
    },
    [apply, queue],
  )
  const change = useCallback(
    (index: number, spread: Spread, text: string) =>
      withUndo({ ok: true, state: changeAt(latest.current, index, spread) }, text),
    [withUndo],
  )
  const insertSpread = useCallback(
    (index: number, spread: Spread, text: (pages: string) => string) =>
      withUndo(insertAt(latest.current, index, spread), text(pagesOf(index))),
    [withUndo],
  )
  /** Shuffle on a cell; on a spread with an arrangement of its own one step told by the `layout-gone` toast, whose
   *  `Undo` puts the cells back (rd-book-1 2.6); a standing one of an earlier change closes first. */
  const shuffle = useCallback(
    (index: number) => {
      const { state: next, gone } = shuffleAt(latest.current, index)
      if (gone === null) {
        latest.current = next
        setState(next)
        return
      }
      queue.close(LAYOUT_GONE)
      withUndo({ ok: true, state: next }, gone, LAYOUT_GONE)
    },
    [queue, withUndo],
  )
  const move = useCallback((index: number, by: -1 | 1) => {
    const moved = moveBy(latest.current, index, by)
    if (!moved) return null
    latest.current = moved.state
    setState(moved.state)
    return moved.said
  }, [])
  /** A spread carried into a gap (rd-book B7): one step, told by a toast whose `Undo` puts the order back. */
  const moveSpread = useCallback(
    (index: number, at: number) => {
      const moved = moveTo(latest.current, index, at)
      return moved ? withUndo({ ok: true, state: moved.state }, moved.said) : false
    },
    [withUndo],
  )
  // a scenario's operation, once, as the user would have done it
  const started = useRef(false)
  useEffect(() => {
    if (!op || started.current) return
    started.current = true
    const spread = latest.current.cells[op.at]?.spread
    if (op.kind === "add") add(op.at)
    else if (spread) remove(op.at, spread)
  }, [op, add, remove])
  // the same array while the cells stay: the whole book's close-up measures only when the book changes
  const keys = useMemo(() => state.cells.map((c) => c.key), [state.cells])
  return { state, keys, add, duplicate, remove, shuffle, move, moveSpread, change, insertSpread }
}
