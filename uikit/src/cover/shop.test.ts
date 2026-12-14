import { describe, expect, it } from "vitest"
import { cm, mm, printedPages, type Shop, shopLine, shopWarnings, spineMm, spineNote } from "./shop"

const RULE: Shop = {
  id: "rule",
  name: "Rule Shop",
  own: false,
  bleed: 3,
  safe: 5,
  pages: { least: 20, most: 120 },
  side: { least: 50, most: 500 },
  spine: { kind: "rule", base: 8, perPage: 0.2 },
}

const TABLE: Shop = {
  ...RULE,
  id: "table",
  name: "Table Shop",
  bleed: 3.175,
  safe: 12.7,
  pages: { least: 26, most: 130 },
  side: { least: 152, most: 305 },
  spine: {
    kind: "table",
    rows: [
      { upTo: 50, mm: 7 },
      { upTo: 90, mm: 10 },
    ],
  },
}

describe("spineMm", () => {
  it("sets the spine by the shop's rule, the pages held inside its range", () => {
    expect(spineMm(RULE, 110)).toBe(30)
    expect(spineMm(RULE, 120)).toBe(32)
    expect(spineMm(RULE, 4)).toBe(12)
    expect(spineMm(RULE, 400)).toBe(32)
    expect(spineMm(RULE, 33)).toBe(14.6)
  })

  it("reads the shop's table: the first row that holds the pages, else its last", () => {
    expect(spineMm(TABLE, 20)).toBe(7)
    expect(spineMm(TABLE, 50)).toBe(7)
    expect(spineMm(TABLE, 51)).toBe(10)
    expect(spineMm(TABLE, 128)).toBe(10)
    expect(spineMm({ ...TABLE, spine: { kind: "table", rows: [] } }, 40)).toBe(0)
  })

  it("names the printed pages and writes the note", () => {
    expect(printedPages(TABLE, 10)).toBe(26)
    expect(spineNote(RULE, 110)).toBe("Spine 30 mm for 110 pages")
  })
})

describe("the shop's line", () => {
  it("writes mm and cm without trailing zeros", () => {
    expect(mm(3.175)).toBe("3.175 mm")
    expect(mm(3)).toBe("3 mm")
    expect(cm(152)).toBe("15.2")
    expect(cm(150)).toBe("15")
    expect(shopLine(TABLE)).toBe("Bleed 3.175 mm, safe 12.7 mm")
  })
})

describe("shopWarnings", () => {
  const book = { w: 280, h: 210, pages: 40, bleed: 3, shop: "rule" }

  it("says nothing when the book fits the shop passed in", () => {
    expect(shopWarnings(book, RULE)).toEqual([])
  })

  it("has its one warning alone when the library does not hold the book's shop", () => {
    expect(shopWarnings({ ...book, w: 10, pages: 2 }, undefined)).toEqual([
      { lead: "This book’s print shop is not in this library.", rest: "Polka uses Generic." },
    ])
  })

  it("warns in order: width, height, bleed, fewest pages", () => {
    expect(shopWarnings({ w: 150, h: 310, pages: 20, bleed: 3, shop: "table" }, TABLE)).toEqual([
      { lead: "Table Shop takes pages from 15.2 cm.", rest: "This page is 15 cm wide." },
      { lead: "Table Shop takes pages up to 30.5 cm.", rest: "This page is 31 cm high." },
      { lead: "Table Shop takes a bleed of 3.175 mm.", rest: "This book has 3 mm." },
      { lead: "Table Shop prints 26 pages or more.", rest: "This book has 20 and will print as 26." },
    ])
  })

  it("warns of too many pages", () => {
    expect(shopWarnings({ ...book, pages: 140 }, RULE)).toEqual([
      { lead: "Rule Shop prints up to 120 pages.", rest: "This book has 140." },
    ])
  })
})
