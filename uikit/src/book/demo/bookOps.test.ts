import { act, renderHook } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { ToastQueue } from "../../ui/ToastRegion/ToastRegion"
import { BOOK, samplePhoto, type Spread } from "./book"
import {
  LAST_SPREAD,
  TOO_MANY,
  addAfter,
  asPage,
  asPair,
  type BookCells,
  bookFrom,
  cellsOf,
  deletedText,
  deletedWords,
  duplicateAt,
  endSide,
  insertAt,
  joinedAt,
  moveBy,
  moveTo,
  pageRelaid,
  removeAt,
  useBookOps,
  withGrounds,
} from "./bookOps"
import { photosOn, relaid } from "./dropPlaces"
import { layoutById } from "./layouts"
import { SINGLE_BOOK, SINGLE_LAST, singleFrom } from "./singleBook"

/* The Layouts sheet's Background on a spread (Designer Spec rd-demo-book 6, B11): it sets the spread's ground by the
   spread's key, also where the spread has a ground of its own. */

const plain = bookFrom(BOOK, cellsOf(BOOK))
const keys = plain.spreads.map((_, i) => i)
/** Pages 107–108: Black of their own. */
const BLACK_AT = plain.spreads.findIndex((s) => s.pages === "107–108")

describe("withGrounds", () => {
  it("keeps the book as it is when no swatch was taken", () => {
    expect(withGrounds(plain, keys, new Map())).toBe(plain)
  })

  it("sets the swatch's colour over a spread's own ground, by its key, and leaves the others", () => {
    expect(plain.spreads[BLACK_AT]?.ground).toBe("#111111")
    const out = withGrounds(plain, keys, new Map([[BLACK_AT, "#f2ecdf"]]))
    expect(out.spreads[BLACK_AT]?.ground).toBe("#f2ecdf")
    expect(out.spreads.filter((s, i) => s !== plain.spreads[i])).toHaveLength(1)
  })

  it("takes the ground away for `null` (the kit's paper)", () => {
    const out = withGrounds(plain, keys, new Map([[BLACK_AT, null]]))
    expect(out.spreads[BLACK_AT]).not.toHaveProperty("ground")
    expect(out.spreads[BLACK_AT]?.layout).toBe(plain.spreads[BLACK_AT]?.layout)
  })

  it("follows the key, not the place: a spread moved keeps the colour it was given", () => {
    const moved = [...keys.slice(1), 0]
    const out = withGrounds(plain, moved, new Map([[0, "#3a3a38"]]))
    expect(out.spreads.at(-1)?.ground).toBe("#3a3a38")
    expect(out.spreads[0]?.ground).toBe(plain.spreads[0]?.ground)
  })
})

/* The single sample's ends (Designer Spec rd-prod-w2-1 §3.6, §4): labels and sentences by the product's rule, the
   ends keep their places, add / duplicate / delete at the ends lay the cell that changes its page count out again. */

function need<T>(v: T | null | undefined, what = "value"): T {
  if (v === null || v === undefined) throw new Error(`no ${what}`)
  return v
}

const single = cellsOf(SINGLE_BOOK)
const pairs = cellsOf(BOOK)
const ok = (r: ReturnType<typeof addAfter>): BookCells => {
  if (!r.ok) throw new Error(r.refusal)
  return r.state
}
/** The book's labels after an op, as the demo draws them. */
const labels = (state: BookCells) => singleFrom(bookFrom(SINGLE_BOOK, state)).spreads.map((s) => s.pages)
const EPS = 1e-6
const onRight = (s: Spread) => s.layout.frames.every((f) => f.x >= 0.5 - EPS)
const onLeft = (s: Spread) => s.layout.frames.every((f) => f.x + f.w <= 0.5 + EPS)
const photo = (id: string) => samplePhoto(id)
const spreadOf = (n: number): Spread => {
  const layout = relaid(n)
  return { pages: "", layout, photos: layout.frames.map((_, k) => photo(String(10 + k))) }
}

describe("a single book's cells (rd-prod-w2-1 §3.6, §4)", () => {
  it("knows its ends: page 1 right, the last page left; a pair book none", () => {
    expect(single.single).toBe(true)
    expect(pairs).not.toHaveProperty("single")
    expect(endSide(single, 0)).toBe("right")
    expect(endSide(single, SINGLE_LAST)).toBe("left")
    expect(endSide(single, 1)).toBeUndefined()
    expect(endSide(single, SINGLE_LAST - 1)).toBeUndefined()
    expect(endSide(pairs, 0)).toBeUndefined()
    expect(endSide(pairs, pairs.cells.length - 1)).toBeUndefined()
  })

  it("Alt ↑ ↓ (moveBy): no move takes an end or lands on one; pairs move with the product's labels", () => {
    expect(moveBy(single, 0, 1)).toBeNull()
    expect(moveBy(single, 0, -1)).toBeNull()
    expect(moveBy(single, 1, -1)).toBeNull()
    expect(moveBy(single, SINGLE_LAST, -1)).toBeNull()
    expect(moveBy(single, SINGLE_LAST - 1, 1)).toBeNull()
    const down = need(moveBy(single, 1, 1))
    expect(down.said).toBe("Pages 2–3 moved after 4–5")
    expect(down.state.single).toBe(true)
    expect(down.state.cells.map((c) => c.key).slice(0, 3)).toEqual([0, 2, 1])
    expect(need(moveBy(single, 3, -1)).said).toBe("Pages 6–7 moved before 4–5")
    // a pair book as before
    expect(need(moveBy(pairs, 3, -1)).said).toBe("Pages 7–8 moved before 5–6")
    expect(need(moveBy(pairs, 0, 1)).said).toBe("Pages 1–2 moved after 3–4")
  })

  it("a carried spread (moveTo): no gap before page 1 or after the last; the gap before the last page says after", () => {
    expect(need(moveTo(single, 2, 1)).said).toBe("Pages 4–5 moved before 2–3")
    expect(moveTo(single, 2, 0)).toBeNull()
    expect(moveTo(single, 2, single.cells.length)).toBeNull()
    expect(moveTo(single, 0, 3)).toBeNull()
    expect(moveTo(single, SINGLE_LAST, 3)).toBeNull()
    const end = need(moveTo(single, 3, SINGLE_LAST))
    expect(end.said).toBe("Pages 6–7 moved after 108–109")
    expect(end.state.cells.at(-1)?.key).toBe(SINGLE_LAST)
    expect(end.state.cells.at(-2)?.key).toBe(3)
    // a pair book: before the first and after the last as before
    expect(need(moveTo(pairs, 3, 0)).said).toBe("Pages 7–8 moved before 1–2")
    expect(need(moveTo(pairs, 3, pairs.cells.length)).said).toBe(
      `Pages 7–8 moved after ${String(2 * pairs.cells.length - 1)}–${String(2 * pairs.cells.length)}`,
    )
    expect(need(moveTo(pairs, 3, pairs.cells.length - 1)).said).toBe(
      `Pages 7–8 moved before ${String(2 * pairs.cells.length - 1)}–${String(2 * pairs.cells.length)}`,
    )
  })

  it("Add spread after page 1: a new pair 2–3, nothing else laid out again", () => {
    const state = ok(addAfter(single, 0))
    expect(state.single).toBe(true)
    expect(state.cells[0]).toBe(single.cells[0])
    expect(state.cells[1]?.spread.layout.id).toBe("one-per-page")
    expect(state.cells[1]?.spread.photos).toEqual([null, null])
    expect(state.cells[2]).toBe(single.cells[1])
    expect(labels(state).slice(0, 3)).toEqual(["1", "2–3", "4–5"])
  })

  it("Add spread after the last page: a new empty last page 112; 110 a pair 110–111 laid out again", () => {
    const state = ok(addAfter(single, SINGLE_LAST))
    const page = need(state.cells.at(-1)).spread
    const old = need(state.cells.at(-2))
    expect(page.photos).toEqual([null])
    expect(page.layout.id).toBe("one-per-page")
    expect(onLeft(page)).toBe(true)
    expect(old.key).toBe(SINGLE_LAST)
    expect(old.spread.layout).toBe(layoutById("one-per-page"))
    expect(old.spread.photos).toEqual([samplePhoto("88"), null])
    expect(labels(state).slice(-2)).toEqual(["110–111", "112"])
  })

  it("Duplicate the last page: the copy is the new last page, the old one a pair; page 1's copy is the pair 2–3", () => {
    const shown = need(single.cells[SINGLE_LAST]).spread
    const state = ok(duplicateAt(single, SINGLE_LAST, shown))
    expect(need(state.cells.at(-1)).spread).toBe(shown)
    expect(need(state.cells.at(-2)).spread.photos).toEqual([samplePhoto("88"), null])
    expect(labels(state).slice(-2)).toEqual(["110–111", "112"])
    const first = need(single.cells[0]).spread
    const copied = ok(duplicateAt(single, 0, first))
    expect(copied.cells[0]).toBe(single.cells[0])
    expect(copied.cells[1]?.spread).toBe(first)
    expect(labels(copied).slice(0, 2)).toEqual(["1", "2–3"])
    // a pair book as before
    const pairCopy = ok(duplicateAt(pairs, 2, need(pairs.cells[2]).spread))
    expect(pairCopy.cells[3]?.spread).toBe(pairs.cells[2]?.spread)
    expect(pairCopy.cells[2]).toBe(pairs.cells[2])
  })

  it("a page that becomes a pair loses no photo; a pair that becomes a page takes a layout by its photos (w2-2 §4)", () => {
    const three = spreadOf(3)
    expect(photosOn(asPair(three))).toBe(3)
    expect(asPair(three).layout.frames).toHaveLength(3)
    const two = asPair({ ...three, photos: three.photos.slice(0, 2), layout: relaid(2) })
    expect(two.layout).toBe(layoutById("one-per-page"))
    // 1 one-per-page, 2 offset-pair, 3 hero-two, 4 or more hero-grid (five frames)
    const want: readonly (readonly [number, string, number])[] = [
      [1, "one-per-page", 1],
      [2, "offset-pair", 2],
      [3, "hero-two", 3],
      [4, "hero-grid", 4],
      [5, "hero-grid", 5],
      [6, "hero-grid", 5],
    ]
    for (const [n, id, kept] of want) {
      for (const side of ["left", "right"] as const) {
        const pair = spreadOf(n)
        const page = asPage(pair, side)
        expect(page.layout.id).toBe(id)
        expect(page.photos.filter((p) => p !== null)).toEqual(pair.photos.slice(0, kept))
        expect(side === "left" ? onLeft(page) : onRight(page)).toBe(true)
      }
    }
    expect(asPage(spreadOf(4), "right").photos).toEqual([...spreadOf(4).photos, null])
    const none = asPage({ ...three, photos: [] }, "left")
    expect(none.layout.id).toBe("one-per-page")
    expect(none.photos).toEqual([null])
  })

  it("the page's layouts for 1 to 6 photos stay on its half", () => {
    for (const side of ["left", "right"] as const) {
      for (let n = 1; n <= 6; n++) {
        const l = pageRelaid(n, side)
        expect(l.frames).toHaveLength(n)
        const s: Spread = { pages: "", layout: l, photos: [] }
        expect(side === "left" ? onLeft(s) : onRight(s)).toBe(true)
      }
    }
    expect(pageRelaid(1, "left").id).toBe("one-per-page")
    expect(pageRelaid(2, "left").frames).toHaveLength(2)
    expect(pageRelaid(4, "right").id).toBe("contact-2x2")
    expect(pageRelaid(6, "right").id).toBe("contact-3x2")
  })

  it("Delete page 1: 2–3 is page 1 now, laid out again as one page; the last page: 108–109 is page 108", () => {
    const state = ok(removeAt(single, 0))
    const now = need(state.cells[0])
    expect(now.key).toBe(1)
    expect(onRight(now.spread)).toBe(true)
    expect(now.spread.layout.id).toBe("offset-pair")
    expect(now.spread.photos).toEqual(need(single.cells[1]).spread.photos.filter((p) => p !== null))
    expect(labels(state)[0]).toBe("1")
    const end = ok(removeAt(single, SINGLE_LAST))
    const last = need(end.cells.at(-1))
    expect(last.key).toBe(SINGLE_LAST - 1)
    expect(onLeft(last.spread)).toBe(true)
    expect(labels(end).at(-1)).toBe("108")
    // a pair between: nothing else laid out again
    const mid = ok(removeAt(single, 5))
    expect(mid.cells[4]).toBe(single.cells[4])
    expect(mid.cells[5]).toBe(single.cells[6])
    expect(removeAt({ ...single, cells: single.cells.slice(0, 1) }, 0)).toEqual({ ok: false, refusal: LAST_SPREAD })
  })

  it("the delete toast (§4): the kit's three forms with Page; the neighbour named when it lost photos", () => {
    const empty: Spread = { pages: "", layout: relaid(1), photos: [null] }
    expect(deletedText(empty, "Page")).toBe("Page deleted.")
    expect(deletedText(spreadOf(1), "Page")).toBe("Page deleted. Its photo is back in the tray.")
    expect(deletedText(spreadOf(3), "Spread")).toBe("Spread deleted. Its 3 photos are back in the tray.")
    // the sample's page 1 (no photo) before 2–3 (two photos, offset-pair keeps both): the kit's form (scenario 11)
    expect(photosOn(need(single.cells[1]).spread)).toBe(2)
    expect(deletedWords(single, 0, need(single.cells[0]).spread)).toBe("Page deleted.")
    const lastPage = need(single.cells[SINGLE_LAST]).spread
    const near = (spread: Spread, at: number): BookCells => ({
      ...single,
      cells: single.cells.map((c, i) => (i === at ? { ...c, spread } : c)),
    })
    // a neighbour of six photos (hero-grid keeps five), a deleted page of one: 2 back
    expect(deletedWords(near(spreadOf(6), SINGLE_LAST - 1), SINGLE_LAST, lastPage)).toBe(
      "Page deleted. Pages 108–109 are page 108 now. 2 photos are back in the tray.",
    )
    expect(deletedWords(near(spreadOf(6), 1), 0, empty)).toBe(
      "Page deleted. Pages 2–3 are page 1 now. 1 photo is back in the tray.",
    )
    // the neighbour kept all (1 to 5 photos): the kit's forms
    for (const n of [1, 2, 3, 4, 5]) {
      expect(deletedWords(near(spreadOf(n), SINGLE_LAST - 1), SINGLE_LAST, lastPage)).toBe(
        "Page deleted. Its photo is back in the tray.",
      )
    }
    expect(deletedWords(near(spreadOf(2), 1), 0, empty)).toBe("Page deleted.")
    // a pair: the spread's words
    expect(deletedWords(single, 4, spreadOf(2))).toBe("Spread deleted. Its 2 photos are back in the tray.")
    expect(deletedWords(pairs, 0, spreadOf(2))).toBe("Spread deleted. Its 2 photos are back in the tray.")
  })

  it("photos joined on an end: laid out again on the page, the toast says page; elsewhere as given", () => {
    const joined = spreadOf(2)
    const text = "Added. The spread laid itself out again."
    const at0 = joinedAt(single, 0, joined, text)
    const page = need(at0.state.cells[0]).spread
    expect(onRight(page)).toBe(true)
    expect(page.photos).toEqual(joined.photos)
    expect(at0.text).toBe("Added. The page laid itself out again.")
    expect(joinedAt(single, 0, joined, "2 of 3 photos added. The spread laid itself out again.").text).toBe(
      "2 of 3 photos added. The page laid itself out again.",
    )
    const atLast = need(joinedAt(single, SINGLE_LAST, joined, text).state.cells[SINGLE_LAST]).spread
    expect(onLeft(atLast)).toBe(true)
    // on its page already (Fill empty frames): as given
    const kept = need(single.cells[SINGLE_LAST]).spread
    expect(joinedAt(single, SINGLE_LAST, kept, "Filled.").state.cells[SINGLE_LAST]?.spread).toBe(kept)
    // a pair: as given
    const mid = joinedAt(single, 3, joined, text)
    expect(mid.text).toBe(text)
    expect(mid.state.cells[3]?.spread).toBe(joined)
  })

  it("a single book takes 120 pages: one cell more than a pair book of 60 spreads", () => {
    const fill = (n: number, s?: true): BookCells => ({
      cells: Array.from({ length: n }, (_, key) => ({ key, spread: spreadOf(1) })),
      next: n,
      ...(s ? { single: s } : {}),
    })
    expect(insertAt(fill(60, true), 1, spreadOf(1)).ok).toBe(true)
    expect(insertAt(fill(61, true), 1, spreadOf(1))).toEqual({ ok: false, refusal: TOO_MANY })
    expect(insertAt(fill(59), 1, spreadOf(1)).ok).toBe(true)
    expect(insertAt(fill(60), 1, spreadOf(1))).toEqual({ ok: false, refusal: TOO_MANY })
    expect(addAfter(fill(61, true), 60)).toEqual({ ok: false, refusal: TOO_MANY })
  })
})

describe("useBookOps on the single book", () => {
  const texts = (q: ToastQueue) => q.visible.map((t) => t.text)

  it("Delete page 1 with Undo: page 1 and 2–3 both back as they were", () => {
    const queue = new ToastQueue()
    const { result } = renderHook(() => useBookOps(SINGLE_BOOK, queue, undefined))
    const before = result.current.state
    act(() => {
      result.current.remove(0, need(before.cells[0]).spread)
    })
    expect(result.current.state.cells[0]?.key).toBe(1)
    expect(result.current.state.cells[0]?.spread).not.toBe(before.cells[1]?.spread)
    const toast = need(queue.visible[0])
    expect(toast.text).toBe(deletedWords(before, 0, need(before.cells[0]).spread))
    act(() => {
      need(toast.action?.onAction, "Undo")()
    })
    expect(result.current.state.cells).toEqual(before.cells)
  })

  it("Undo of a pair's delete puts only that spread back (another spread's later change stays)", () => {
    const queue = new ToastQueue()
    const { result } = renderHook(() => useBookOps(SINGLE_BOOK, queue, undefined))
    const before = result.current.state
    act(() => {
      result.current.remove(4, need(before.cells[4]).spread)
    })
    const toast = need(queue.visible[0])
    expect(toast.text.startsWith("Spread deleted.")).toBe(true)
    act(() => {
      result.current.change(8, spreadOf(2), "Changed.")
    })
    act(() => {
      need(toast.action?.onAction, "Undo")()
    })
    expect(result.current.state.cells[4]).toBe(before.cells[4])
    // index 8 after the delete is the spread keyed 9: changed, and still changed after the Undo
    expect(result.current.state.cells[9]?.key).toBe(9)
    expect(result.current.state.cells[9]?.spread).not.toBe(before.cells[9]?.spread)
    expect(result.current.state.cells[1]).toBe(before.cells[1])
  })

  it("photos joined on page 1: the page's toast; a gap's new spread named by the product's labels", () => {
    const queue = new ToastQueue({ max: 5 })
    const { result } = renderHook(() => useBookOps(SINGLE_BOOK, queue, undefined))
    act(() => {
      result.current.change(0, spreadOf(1), "Added. The spread laid itself out again.")
    })
    expect(texts(queue)).toContain("Added. The page laid itself out again.")
    expect(onRight(need(result.current.state.cells[0]).spread)).toBe(true)
    act(() => {
      result.current.insertSpread(2, spreadOf(2), (pages) => `Pages ${pages} added.`)
    })
    expect(texts(queue)).toContain("Pages 4–5 added.")
  })

  it("a new spread past 120 pages is refused with the toast", () => {
    const queue = new ToastQueue()
    const big = {
      ...SINGLE_BOOK,
      spreads: Array.from({ length: 61 }, (_, i) => need(SINGLE_BOOK.spreads[Math.min(i, SINGLE_LAST)])),
    }
    const { result } = renderHook(() => useBookOps(big, queue, undefined))
    let done: boolean | undefined
    act(() => {
      done = result.current.insertSpread(2, spreadOf(1), (pages) => `Pages ${pages} added.`)
    })
    expect(done).toBe(false)
    expect(texts(queue)).toEqual([TOO_MANY])
    expect(result.current.state.cells).toHaveLength(61)
  })
})
