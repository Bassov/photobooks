import { afterEach, describe, expect, it } from "vitest"
import { gapAt, pageWords, relaidToast } from "./dropPlaces"

/* The whole book's gaps (Designer Spec rd-book 4.3; rd-prod-w2-1 §3.6): between two spreads, before the first and
   after the last; a single first or last page (`data-side`) keeps its place, no gap beside it at the book's end. */

afterEach(() => {
  document.body.innerHTML = ""
})

const W = 266
const STEP = 284
const PAPER = 100

/** A box at `x` of the one row (`top` 0, 124 tall), its paper 100 tall. */
function at(el: HTMLElement, x: number) {
  el.getBoundingClientRect = () => new DOMRect(x, 0, W, 124)
  const paper = document.createElement("div")
  paper.getBoundingClientRect = () => new DOMRect(x, 0, W, PAPER)
  el.append(paper)
}

/** The grid of `spreads` spreads in one row: the cover, the front endpaper, the spreads, the back endpaper, the back
 *  cover; `ends`: the first and the last spread are single pages. */
function grid(spreads: number, ends: boolean) {
  const wrap = document.createElement("div")
  wrap.getBoundingClientRect = () => new DOMRect(0, 0, 4000, 200)
  const g = document.createElement("div")
  wrap.append(g)
  document.body.append(wrap)
  for (let i = 0; i < spreads + 4; i++) {
    const cell = document.createElement("div")
    at(cell, i * STEP)
    if (ends && i === 2) cell.setAttribute("data-side", "right")
    if (ends && i === spreads + 1) cell.setAttribute("data-side", "left")
    g.append(cell)
  }
  return g
}

/** The middle of the gap after child `i`, at the label row's height. */
const after = (i: number) => [i * STEP + W + 9, 112] as const

describe("gapAt", () => {
  it("a book of pairs: before the first spread, between two, after the last; never beside the covers", () => {
    const g = grid(4, false)
    expect(gapAt(g, ...after(1))).toMatchObject({ at: 0, l: 1, r: 2, left: STEP + W + 7.5, top: 0, height: PAPER })
    expect(gapAt(g, ...after(2))?.at).toBe(1)
    expect(gapAt(g, ...after(5))).toMatchObject({ at: 4, l: 5, r: 6 })
    expect(gapAt(g, ...after(0))).toBeNull()
    expect(gapAt(g, ...after(6))).toBeNull()
  })

  it("a single first and last page: no gap before page 1 nor after the last page; the gaps between take", () => {
    const g = grid(4, true)
    expect(gapAt(g, ...after(1))).toBeNull()
    expect(gapAt(g, ...after(2))).toMatchObject({ at: 1, l: 2, r: 3 })
    expect(gapAt(g, ...after(4))).toMatchObject({ at: 3, l: 4, r: 5 })
    expect(gapAt(g, ...after(5))).toBeNull()
  })

  it("only the end that is single keeps its place", () => {
    const g = grid(3, false)
    g.children[2]?.setAttribute("data-side", "right")
    expect(gapAt(g, ...after(1))).toBeNull()
    expect(gapAt(g, ...after(4))).toMatchObject({ at: 3 })
  })
})

describe("the page's toast (rd-prod-w2-1 4.7)", () => {
  it("says page where the spread's says spread", () => {
    expect(pageWords(relaidToast(1, 1))).toBe("Added. The page laid itself out again.")
    expect(pageWords(relaidToast(2, 3))).toBe("2 of 3 photos added. The page laid itself out again.")
    expect(pageWords("Filled.")).toBe("Filled.")
  })
})
