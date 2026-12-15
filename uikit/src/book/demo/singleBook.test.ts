import { describe, expect, it } from "vitest"
import { trayCounts } from "../../frame/Tray/trayModel"
import { BOOK, COVER_PHOTO } from "./book"
import { paperOf } from "./paper"
import {
  label,
  named,
  onPage,
  onSpread,
  pageRow,
  pagerWords,
  sideOf,
  SINGLE_BOOK,
  SINGLE_CELLS,
  SINGLE_LAST,
  singleFrom,
} from "./singleBook"
import { trayOf } from "./trayOf"

/* The single sample (Designer Spec rd-prod-w2-1 §2, rd-prod-w2-2 §2 and §4). */

const numbers = (i: number) =>
  paperOf(SINGLE_BOOK, i, "A")
    .items.filter((it) => it.kind === "number")
    .map((it) => [it.side, it.text])

const linesOf = (i: number) =>
  (SINGLE_BOOK.spreads[i]?.made?.layers ?? []).flatMap((l) => (l.kind === "text" ? [l.lines] : []))

describe("SINGLE_BOOK", () => {
  it("has 56 cells and 110 pages, labelled as the product prints them", () => {
    expect(SINGLE_CELLS).toBe(56)
    expect(SINGLE_BOOK.spreads).toHaveLength(56)
    expect(SINGLE_BOOK.pages).toBe(110)
    expect(SINGLE_BOOK.ends).toBe("single")
    const labels = SINGLE_BOOK.spreads.map((s) => s.pages)
    expect(labels.slice(0, 3)).toEqual(["1", "2–3", "4–5"])
    expect(labels.slice(-3)).toEqual(["106–107", "108–109", "110"])
    expect(labels).toEqual(SINGLE_BOOK.spreads.map((_, i) => label(i)))
  })

  it("leaves the pair sample as it is", () => {
    expect(BOOK.ends).toBeUndefined()
    expect(BOOK.spreads).toHaveLength(55)
    expect(BOOK.spreads[0]?.pages).toBe("1–2")
    expect(numbers(1)).not.toEqual(
      paperOf(BOOK, 1, "A")
        .items.filter((it) => it.kind === "number")
        .map((it) => [it.side, it.text]),
    )
    expect(
      paperOf(BOOK, 1, "A")
        .items.filter((it) => it.kind === "number")
        .map((it) => it.text),
    ).toEqual(["3", "4"])
  })

  it("keeps the sample's spreads, each one page earlier", () => {
    for (let i = 0; i < BOOK.spreads.length; i++) {
      const was = BOOK.spreads[i]
      const now = SINGLE_BOOK.spreads[i]
      expect(now?.layout).toEqual(was?.layout)
      expect(now?.photos).toEqual(was?.photos)
    }
    expect(numbers(1)).toEqual([
      ["l", "2"],
      ["r", "3"],
    ])
    expect(numbers(3)).toEqual([
      ["l", "6"],
      ["r", "7"],
    ])
  })

  it("lists the plates one page earlier and counts eighty-eight photographs", () => {
    const lines = linesOf(54).flat()
    expect(lines).toContain("2–21")
    expect(lines).toContain("106–107")
    expect(lines).not.toContain("3–22")
    expect(lines.some((l) => l.startsWith("Eighty-eight photographs on 110 pages"))).toBe(true)
    expect(lines.some((l) => l.includes("Eighty-seven"))).toBe(false)
  })

  it("closes with picture 88 on the last page, inside its margins, numbered 110", () => {
    const last = SINGLE_BOOK.spreads[SINGLE_LAST]
    expect(last?.pages).toBe("110")
    expect(last?.photos.map((p) => p?.id)).toEqual(["thailand/88"])
    expect(last?.photos[0]?.focus).toEqual({ x: 0.5, y: 0.5 })
    expect(last?.layout.id).toBe("one-per-page")
    expect(last?.layout.name).toBe("One per page")
    const f = last?.layout.frames[0]
    expect(f && onPage(f, "left")).toEqual({
      x: expect.closeTo(36 / 560, 9) as number,
      y: expect.closeTo(18 / 210, 9) as number,
      w: expect.closeTo(482 / 560, 9) as number,
      h: expect.closeTo(174 / 210, 9) as number,
    })
    const number = paperOf(SINGLE_BOOK, SINGLE_LAST, "A").items.find((it) => it.id === "number-l")
    expect(number?.text).toBe("110")
    expect(number?.x).toBeCloseTo(36 / 560 / 2, 9)
    expect(number?.y).toBeCloseTo(1 - 0.52 * (18 / 210), 9)
  })

  it("places 89 of the 91 photographs: picture 88 is on the closing page", () => {
    expect(trayCounts(trayOf(SINGLE_BOOK, COVER_PHOTO.id))).toMatchObject({ placed: 89, all: 91, unplaced: 2 })
  })
})

describe("labels and words", () => {
  it("names a cell by the product's rule", () => {
    expect([0, 1, 3, 54, 55].map((i) => label(i))).toEqual(["1", "2–3", "6–7", "108–109", "110"])
    expect([0, 3, 55].map((i) => named(i))).toEqual(["Page 1", "Pages 6–7", "Page 110"])
    expect([0, 1, 55].map((i) => pagerWords(i))).toEqual(["1 / 110", "2–3 / 110", "110 / 110"])
  })

  it("follows a book of another length", () => {
    expect(label(9, 10)).toBe("18")
    expect(named(9, 10)).toBe("Page 18")
    expect(pagerWords(4, 10)).toBe("8–9 / 18")
  })

  it("relabels the single book after the whole book's ops and leaves a pair book alone", () => {
    const paired = {
      ...SINGLE_BOOK,
      pages: 112,
      spreads: SINGLE_BOOK.spreads.slice(0, 10).map((s, i) => ({ ...s, pages: `${String(2 * i + 1)}–${String(2 * i + 2)}` })),
    }
    const again = singleFrom(paired)
    expect(again.pages).toBe(18)
    expect(again.spreads.map((s) => s.pages).slice(-2)).toEqual(["16–17", "18"])
    expect(singleFrom(BOOK)).toBe(BOOK)
  })
})

describe("a single page", () => {
  it("is page 1 on the right and the last page on the left, only in a single book", () => {
    expect(sideOf(SINGLE_BOOK, 0)).toBe("right")
    expect(sideOf(SINGLE_BOOK, 1)).toBeUndefined()
    expect(sideOf(SINGLE_BOOK, SINGLE_LAST)).toBe("left")
    expect(sideOf(BOOK, 0)).toBeUndefined()
    expect(sideOf(BOOK, BOOK.spreads.length - 1)).toBeUndefined()
  })

  it("converts frames between the spread and its page", () => {
    const f = { x: 0.25, y: 0.1, w: 0.2, h: 0.5 }
    expect(onPage(onSpread(f, "right"), "right")).toEqual(f)
    expect(onSpread(f, "right")).toEqual({ x: 0.625, y: 0.1, w: 0.1, h: 0.5 })
    expect(onSpread(f, "left")).toEqual({ x: 0.125, y: 0.1, w: 0.1, h: 0.5 })
  })

  it("has no layouts in the bar on page 1 and One per page, Full bleed on the last", () => {
    const first = SINGLE_BOOK.spreads[0]
    const last = SINGLE_BOOK.spreads[SINGLE_LAST]
    expect(first && pageRow(first, "right")).toEqual([])
    const row = last ? pageRow(last, "left") : []
    expect(row.map((l) => l.name)).toEqual(["One per page", "Full bleed"])
    expect(row[0]).toBe(last?.layout)
    expect(row[1]?.frames).toEqual([{ x: 0, y: 0, w: 0.5, h: 1 }])
    // on page 1 the bound edge (21 mm) is on the left of the right-hand half
    const right = last ? pageRow(last, "right") : []
    expect(right[0]?.frames[0]?.x).toBeCloseTo(0.5 + 21 / 560, 9)
    expect(right[1]?.frames[0]?.x).toBe(0.5)
  })
})
