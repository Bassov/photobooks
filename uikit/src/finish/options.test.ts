import { describe, expect, it } from "vitest"
import { CHECKING } from "./check"
import { checkFor, makes, OPTIONS_AT_REST, OPTIONS_WORDS, type PdfOptionsValue, summary } from "./options"

const at = (patch: Partial<PdfOptionsValue>): PdfOptionsValue => ({ ...OPTIONS_AT_REST, ...patch })
const BOOK = { pages: 110, sheets: 28, cover: "62 × 24 cm" }

describe("OPTIONS_WORDS.bleedOn", () => {
  it("names the shop's bleed", () => {
    expect(OPTIONS_WORDS.bleedOn(3, "Generic")).toBe("3 mm, from Generic")
    expect(OPTIONS_WORDS.bleedOn(5, "Lulu")).toBe("5 mm, from Lulu")
  })
})

describe("summary", () => {
  it("says the pages and cover, or the booklet, with or without marks", () => {
    expect(summary(OPTIONS_AT_REST)).toBe("Pages and cover, crop marks, no booklet")
    expect(summary(at({ bleed: false }))).toBe("Pages and cover, no marks, no booklet")
    expect(summary(at({ booklet: "4 pages a side" }))).toBe("Booklet of 4 pages a side, crop marks, no cover")
  })
})

describe("makes", () => {
  it("names the pages and the cover file from the numbers it is given", () => {
    expect(makes(OPTIONS_AT_REST, BOOK)).toBe(
      "110 pages in one file. The cover in another, 62 × 24 cm with its spine.",
    )
    expect(makes(at({ bleed: false }), { pages: 40, sheets: 0, cover: "40 × 20 cm" })).toBe(
      "40 pages in one file, at the trim size. The cover in another, 40 × 20 cm with its spine.",
    )
  })

  it("names a booklet's sheets and how it is made", () => {
    expect(makes(at({ booklet: "2 pages a side" }), BOOK)).toBe(
      "For a printer that prints both sides: 110 pages on 28 sheets, to fold and staple. No cover file.",
    )
    expect(makes(at({ booklet: "4 pages a side" }), { ...BOOK, sheets: 14 })).toBe(
      "For a printer that prints both sides: 110 pages on 14 sheets, to cut, fold and staple. No cover file.",
    )
  })
})

describe("checkFor", () => {
  const rows = [
    { kind: "look", text: "pages" },
    { kind: "look", text: "cover", cover: true },
  ] as const

  it("keeps the list without a booklet, and while checking", () => {
    expect(checkFor(rows, OPTIONS_AT_REST)).toBe(rows)
    expect(checkFor(CHECKING, at({ booklet: "2 pages a side" }))).toBe(CHECKING)
  })

  it("drops the cover's rows with a booklet", () => {
    expect(checkFor(rows, at({ booklet: "2 pages a side" }))).toEqual([{ kind: "look", text: "pages" }])
  })
})
