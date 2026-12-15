import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { ToastQueue } from "../../ui/ToastRegion/ToastRegion"
import type { SampleBook, Spread } from "./book"
import { type Layout, layoutById } from "./layouts"
import { clearOfText, relaid } from "./paper"
import { customOf, goneWords } from "./custom"
import { fittingFor, suiting } from "./useLayouts"
import { pageWords, photosOn, relaid as relaidFor } from "./dropPlaces"
import { type PageSide, pageContactSheet, pageLayouts } from "./pageLayouts"
import { label, onSpread } from "./singleBook"

/* The whole book's operations on its spreads (Designer spec rd-book 7 B3; hand-off 4.7): add a spread after one,
   duplicate one, delete one with Undo, Shuffle one; a book takes 2 to 120 pages. Pure functions over the book's
   cells (each spread with a key that stays with it while the pages are numbered again), and the demo's hook.
   A book with a single first and last page (`ends: "single"`, Designer Spec rd-prod-w2-1 §3.6, §4): the cells are
   labelled by the product's rule (`1`, `2–3` … `110`), the two ends keep their places (no move takes them or
   lands beyond them), and adding, duplicating or deleting at an end lays the cell that changes its page count out
   again (a page that becomes a pair takes `One per page`; a pair that becomes a page takes a page layout by its
   number of photos, rd-prod-w2-2 §4: 1 `One per page`, 2 `Offset pair`, 3 `Hero + two`, 4 or more `Hero + grid`,
   photos past five back to the tray). */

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
  /** The book starts and ends with a single page (`ends: "single"`). */
  single?: true
}

export const cellsOf = (book: SampleBook): BookCells => ({
  cells: book.spreads.map((spread, key) => ({ key, spread })),
  next: book.spreads.length,
  ...(book.ends === "single" ? { single: true as const } : {}),
})

const pagesOf = (i: number) => `${String(i * 2 + 1)}–${String(i * 2 + 2)}`

/** The label of cell `i`: a pair book's `5–6`, a single book's by the product's rule (`1`, `4–5`, `110`). */
const labelAt = (state: BookCells, i: number) => (state.single ? label(i, state.cells.length) : pagesOf(i))

/** The side of cell `i` when it is a single end of a single book: page 1 `right`, the last page `left`. */
export function endSide(state: BookCells, i: number): PageSide | undefined {
  if (!state.single) return undefined
  if (i === 0) return "right"
  return i === state.cells.length - 1 ? "left" : undefined
}

const EPS = 1e-6

/** Every frame of `layout` stays on its page's half of the spread. */
const onItsPage = (layout: Layout, side: PageSide) =>
  layout.frames.every((f) => (side === "right" ? f.x >= 0.5 - EPS : f.x + f.w <= 0.5 + EPS))

/** The layout `n` photos (1 to 6) lay themselves out on, on one page on `side`, in fractions of the spread:
 *  `One per page` for one, else the first of the page's layouts with as many frames, else a contact sheet of two
 *  rows inside the margins. */
export function pageRelaid(n: number, side: PageSide): Layout {
  const all = pageLayouts(side)
  const own = n === 1 ? all.find((l) => l.id === "one-per-page") : all.find((l) => l.frames.length === n)
  const page = own ?? pageContactSheet(side, Math.ceil(n / 2), 2, 18, 5)
  return { ...page, frames: page.frames.map((f) => onSpread(f, side)) }
}

/** `spread` with `layout`, its photos in order (as many as it has frames; the rest go back to the tray). */
function laidOn(spread: Spread, layout: Layout): Spread {
  const photos = spread.photos.filter((p) => p !== null)
  const made = spread.made ? relaid(spread.made, layout.frames.length) : undefined
  return { ...spread, layout, photos: layout.frames.map((_, k) => photos[k] ?? null), ...(made ? { made } : {}) }
}

/** The page layout a pair of `n` photos takes when it becomes a page (rd-prod-w2-2 §4), by the product's id. */
const asPageId = (n: number): string =>
  n >= 4 ? "hero-grid" : n === 3 ? "hero-two" : n === 2 ? "offset-pair" : "one-per-page"

/** A pair laid out again as the single page on `side` (rd-prod-w2-2 §4): the page layout its number of photos
 *  takes (`asPageId`), its photos in order; past the layout's frames (five) back to the tray. */
export function asPage(spread: Spread, side: PageSide): Spread {
  const id = asPageId(photosOn(spread))
  const page = pageLayouts(side).find((l) => l.id === id)
  if (!page) throw new Error(`no page layout ${id}`)
  return laidOn(spread, { ...page, frames: page.frames.map((f) => onSpread(f, side)) })
}

/** A single page laid out again as a pair (§4): `One per page`; past two photos as a drop lays them, so none goes. */
export function asPair(spread: Spread): Spread {
  const n = photosOn(spread)
  return laidOn(spread, n > 2 ? relaidFor(n) : layoutById("one-per-page"))
}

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

/** The book's pages with one cell more: a pair book's two a cell, a single book's a page, pairs, a page. */
const pagesWithOneMore = (state: BookCells) => 2 * (state.cells.length + (state.single ? 0 : 1))

const insert = (state: BookCells, at: number, spread: Spread): OpResult =>
  pagesWithOneMore(state) > MAX_PAGES
    ? { ok: false, refusal: TOO_MANY }
    : {
        ok: true,
        state: {
          ...state,
          cells: [...state.cells.slice(0, at), { key: state.next, spread }, ...state.cells.slice(at)],
          next: state.next + 1,
        },
      }

/** `page` as the new last page of a single book after its last page `index`, which becomes a pair (§4). */
function newLast(state: BookCells, index: number, page: Spread): OpResult {
  const added = insert(state, index + 1, page)
  const old = state.cells[index]
  return added.ok && old ? { ok: true, state: changeAt(added.state, index, asPair(old.spread)) } : added
}

/** A new spread after `index`: one empty frame a page (the engine's `addSpread`, `fit|fit`), so `2 empty`. After a
 *  single book's last page: a new empty last page, the old one a pair laid out again (§4). */
export const addAfter = (state: BookCells, index: number): OpResult =>
  endSide(state, index) === "left"
    ? newLast(state, index, { pages: "", layout: pageRelaid(1, "left"), photos: [null] })
    : insert(state, index + 1, { pages: "", layout: layoutById("one-per-page"), photos: [null, null] })

/** A copy of `spread` (as shown, its layout and photos) after `index` (Designer spec rd-book 4.7). Of a single
 *  book's last page: the copy is the new last page, the old one a pair laid out again (§4). */
export const duplicateAt = (state: BookCells, index: number, spread: Spread): OpResult =>
  endSide(state, index) === "left" ? newLast(state, index, spread) : insert(state, index + 1, spread)

/** The spread at `index` leaves; the last one cannot (hand-off 4.7). A single book's end: its neighbour is the
 *  end now, laid out again as one page (§4). */
export function removeAt(state: BookCells, index: number): OpResult {
  if (state.cells.length <= 1) return { ok: false, refusal: LAST_SPREAD }
  const cells = state.cells.filter((_, i) => i !== index)
  const side = endSide(state, index)
  const at = index === 0 ? 0 : cells.length - 1
  const next = cells[at]
  if (side && next) cells[at] = { ...next, spread: asPage(next.spread, side) }
  return { ok: true, state: { ...state, cells } }
}

/** The neighbour a single end's delete lays out again: the cell after page 1, the one before the last page. */
const neighbourOf = (state: BookCells, index: number) => state.cells[index === 0 ? 1 : index - 1]

/** The toast after the delete of the cell at `index` (`shown`: as drawn). A spread: `deletedText`. A single end
 *  (§4): the kit's three forms with "Page" while its neighbour keeps all its photos; else the neighbour named, and
 *  every photo that went back (the page's and the neighbour's) counted. */
export function deletedWords(state: BookCells, index: number, shown: Spread): string {
  const side = endSide(state, index)
  const next = side ? neighbourOf(state, index) : undefined
  if (!side || !next) return deletedText(shown, "Spread")
  const lost = photosOn(next.spread) - photosOn(asPage(next.spread, side))
  if (lost === 0) return deletedText(shown, "Page")
  const back = photosOn(shown) + lost
  const now = index === 0 ? "1" : label(index - 1, state.cells.length - 1)
  const was = labelAt(state, index === 0 ? 1 : index - 1)
  return `Page deleted. Pages ${was} are page ${now} now. ${back === 1 ? "1 photo is" : `${String(back)} photos are`} back in the tray.`
}

/** `spread` joined by photos on cell `index` (rd-book B6) and the toast's words: on a single end whose frames
 *  left the page, the photos laid out again on the page, and the toast says "page" (rd-prod-w2-1 4.7). */
export function joinedAt(state: BookCells, index: number, spread: Spread, text: string): { state: BookCells; text: string } {
  const side = endSide(state, index)
  if (!side) return { state: changeAt(state, index, spread), text }
  const page = onItsPage(spread.layout, side) ? spread : laidOn(spread, pageRelaid(Math.max(1, photosOn(spread)), side))
  return { state: changeAt(state, index, page), text: pageWords(text) }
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
 *  cover do not move; nor does a single book's first or last page, nor a pair onto it). */
export function moveBy(state: BookCells, index: number, by: -1 | 1): { state: BookCells; said: string } | null {
  const to = index + by
  const cell = state.cells[index]
  const other = state.cells[to]
  if (!cell || !other || endSide(state, index) || endSide(state, to)) return null
  const cells = [...state.cells]
  cells[to] = cell
  cells[index] = other
  const where = by < 0 ? "before" : "after"
  return { state: { ...state, cells }, said: `Pages ${labelAt(state, index)} moved ${where} ${labelAt(state, to)}` }
}

/** The spread at `index` carried into gap `at` of the whole book (rd-book B7; `at` as `gapAt`'s: the place a new
 *  spread there would take, 0 to the spreads' count). The toast's sentence comes with it, the pages as they were
 *  (`Pages 19–20 moved before 11–12`; `after` the last one at the book's end); null for the gaps beside its own place,
 *  where nothing would change. A single book (rd-prod-w2-1 §3.6): its ends are not carried and no gap before page 1
 *  or after the last page takes a spread; into the gap before the last page it is `after` the pair before it. */
export function moveTo(state: BookCells, index: number, at: number): { state: BookCells; said: string } | null {
  const cell = state.cells[index]
  if (!cell || at === index || at === index + 1 || at < 0 || at > state.cells.length) return null
  if (state.single && (endSide(state, index) || at === 0 || at === state.cells.length)) return null
  const cells = state.cells.filter((_, i) => i !== index)
  const to = at > index ? at - 1 : at
  cells.splice(to, 0, cell)
  const end = at === state.cells.length - (state.single ? 1 : 0)
  const said = end
    ? `Pages ${labelAt(state, index)} moved after ${labelAt(state, at - 1)}`
    : `Pages ${labelAt(state, index)} moved before ${labelAt(state, at)}`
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
  return { state: changeAt(state, index, spread), gone: own ? goneWords(labelAt(state, index), spread.layout) : null }
}

/** The toast after a delete: the photos of the spread (or of a single page, `Page`) go back to the tray. */
export function deletedText(spread: Spread, what: "Spread" | "Page"): string {
  const n = photosOn(spread)
  if (n === 0) return `${what} deleted.`
  if (n === 1) return `${what} deleted. Its photo is back in the tray.`
  return `${what} deleted. Its ${String(n)} photos are back in the tray.`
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
      const before = latest.current
      const cell = before.cells[index]
      // a single end's neighbour, laid out again as one page: Undo puts it back as it was too (§4)
      const next = endSide(before, index) ? neighbourOf(before, index) : undefined
      if (!cell || !apply(removeAt(before, index))) return
      queue.add({
        text: deletedWords(before, index, shown),
        action: {
          label: "Undo",
          onAction: () => {
            const now = latest.current
            const put = restoreAt(now, Math.min(index, now.cells.length), cell)
            const back = next ? { ...put, cells: put.cells.map((c) => (c.key === next.key ? next : c)) } : put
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
    (index: number, spread: Spread, text: string) => {
      const joined = joinedAt(latest.current, index, spread, text)
      return withUndo({ ok: true, state: joined.state }, joined.text)
    },
    [withUndo],
  )
  const insertSpread = useCallback(
    (index: number, spread: Spread, text: (pages: string) => string) => {
      const result = insertAt(latest.current, index, spread)
      if (!result.ok) return apply(result)
      return withUndo(result, text(labelAt(result.state, index)))
    },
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
