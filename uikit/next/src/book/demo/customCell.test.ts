import { describe, expect, it } from "vitest"
import { CUSTOM_BOOK } from "../scenarios/layouts-shuffle/09-custom"
import { BOOK, FOCUS, samplePhoto, type SampleBook, type Spread } from "./book"
import { cellsOf, shuffleAt, shuffled } from "./bookOps"
import { layoutById } from "./layouts"
import { fittingFor } from "./useLayouts"

/* The whole book's cell of a spread with an arrangement of its own (Designer spec rd-book-1 2.6, B24). */

/** Four of the sample's photographs: the family of `Hero + grid`. */
const FOUR = ["05", "06", "07", "08"].map(samplePhoto)
const at = (spread: Spread): SampleBook => ({
  ...BOOK,
  spreads: BOOK.spreads.map((s, i) => (i === FOCUS ? spread : s)),
})
/** The Custom scenario's ten frames, four photographs in the first four. */
const drawn = CUSTOM_BOOK.spreads[FOCUS] as Spread
const custom: Spread = { ...drawn, photos: drawn.layout.frames.map((_, k) => FOUR[k] ?? null) }
const CUSTOM = at(custom)
/** Pages 7–8 as a layout made them: `Hero + grid`, the fifth frame empty. */
const PLAIN = at({ pages: "7–8", layout: layoutById("hero-grid"), photos: [...FOUR, null] })
const frameLayers = (s: Spread) => (s.made?.layers ?? []).filter((l) => l.kind === "frame")
const otherLayers = (s: Spread) => (s.made?.layers ?? []).filter((l) => l.kind !== "frame")

describe("shuffled on a Custom spread (rd-book-1 2.6)", () => {
  it("takes the first layout that suits its four photos, Hero + grid, its frames level, the text kept", () => {
    const out = shuffled(custom)

    expect(out.layout.id).toBe("hero-grid")
    const four = custom.photos.filter((p) => p !== null)
    expect(out.photos.filter((p) => p !== null)).toEqual(four)
    expect(out.photos.slice(0, four.length)).toEqual(four)
    expect(frameLayers(out)).toHaveLength(out.layout.frames.length)
    expect(frameLayers(out).every((l) => !("box" in l) || l.box === undefined)).toBe(true)
    expect(otherLayers(out)).toEqual(otherLayers(custom))
    expect(out.made?.items).toBe(custom.made?.items)
  })

  it("stays as it is when no layout suits (ten empty frames)", () => {
    const empty: Spread = { ...custom, photos: custom.photos.map(() => null) }

    expect(shuffled(empty)).toBe(empty)
  })
})

describe("shuffleAt (rd-book-1 2.6)", () => {
  it("tells that the arrangement is gone, by the cell's pages", () => {
    const state = cellsOf(CUSTOM)

    const { state: next, gone } = shuffleAt(state, FOCUS)

    expect(gone).toBe("Pages 7–8 use Hero + grid. The arrangement you made is gone")
    expect(next.cells[FOCUS]?.spread.layout.id).toBe("hero-grid")
    expect(next.cells[FOCUS]?.key).toBe(state.cells[FOCUS]?.key)
    expect(next.cells.filter((_, i) => i !== FOCUS)).toEqual(state.cells.filter((_, i) => i !== FOCUS))
  })

  it("a spread that is not Custom: the next of its family, as accepted, no toast", () => {
    const state = cellsOf(PLAIN)
    const spread = PLAIN.spreads[FOCUS] as Spread
    const fitting = fittingFor(spread.layout)
    const at = fitting.findIndex((l) => l.id === spread.layout.id)

    const { state: next, gone } = shuffleAt(state, FOCUS)

    expect(gone).toBeNull()
    expect(next.cells[FOCUS]?.spread.layout.id).toBe(fitting[(at + 1) % fitting.length]?.id)
  })

  it("no cell at the index: nothing changes", () => {
    const state = cellsOf(BOOK)

    expect(shuffleAt(state, 99)).toEqual({ state, gone: null })
  })
})
