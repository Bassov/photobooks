import { describe, expect, it } from "vitest"
import { sets } from "../demo/books"
import { pagesTotal, spreadPages, viewLabel, viewsOf } from "./book3d"
import type { Book } from "./engine"

// site-page-numbers: a sample book keeps two pages a spread; a book with single ends (the product's) reads as print.
const [sample] = sets.first(1)
const labels = (b: Book) => viewsOf(b).map((_, v) => viewLabel(b, v))

describe("page numbers", () => {
  it("a sample book keeps two pages a spread", () => {
    if (!sample) throw new Error("no sample book")
    const n = sample.spreads.length
    expect(labels(sample).slice(0, 3)).toEqual(["Title", "1–2", "3–4"])
    expect(labels(sample).at(-2)).toBe(`${String(2 * n - 1)}–${String(2 * n)}`)
    expect(pagesTotal(sample)).toBe(2 * n)
    expect(spreadPages(sample, 0)).toEqual({ L: 1, R: 2 })
  })

  it("a book with single ends: 1, 2–3 … the last page alone", () => {
    if (!sample) throw new Error("no sample book")
    const four: Book = { ...sample, spreads: sample.spreads.slice(0, 3), singleEnds: true }
    expect(labels(four)).toEqual(["Title", "1", "2–3", "4", "End"])
    expect(pagesTotal(four)).toBe(4)
    expect([0, 1, 2].map((i) => spreadPages(four, i))).toEqual([
      { L: 0, R: 1 },
      { L: 2, R: 3 },
      { L: 4, R: 0 },
    ])
    const shelved: Book = { ...sample, spreads: [], views: 13, singleEnds: true }
    expect(labels(shelved).slice(1, 3)).toEqual(["1", "2–3"])
    expect(labels(shelved).at(-2)).toBe("20")
    expect(pagesTotal(shelved)).toBe(20)
    expect(pagesTotal({ ...sample, spreads: sample.spreads.slice(0, 1), singleEnds: true })).toBe(1)
  })
})
