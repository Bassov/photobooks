import { describe, expect, it } from "vitest"
import { ppiOf } from "../design/demo/inspector"
import { COVER_DESIGN, FACTS, PAGES, SPREADS, SPREAD_MM } from "./book"
import { atWidth, fileName, fileSize, isSample, photoOf, photoSrc } from "./photos"
import { BASE, COVER, PHOTOS, PLATES, TRAY, WIDTHS } from "./thailand.data"

/* Check 1 of Designer Spec rd-demo-book 5: the data. */

const picture = SPREADS.filter((s) => s.frames.length > 0)
const onPages = new Set(SPREADS.flatMap((s) => s.frames.map((f) => f.photo)))

describe("sample book data (check 1)", () => {
  it("has 55 spreads and 110 pages", () => {
    expect(SPREADS).toHaveLength(55)
    expect(PAGES).toBe(110)
    expect(SPREADS.map((s) => s.pages[1]).at(-1)).toBe(110)
    expect(SPREADS.every((s, i) => s.i === i && s.pages[0] === 2 * i + 1)).toBe(true)
  })

  it("has 19 spreads of one picture and 34 of two, on spreads 1…53", () => {
    expect(picture.map((s) => s.i)).toEqual(Array.from({ length: 53 }, (_, k) => k + 1))
    expect(picture.filter((s) => s.frames.length === 1)).toHaveLength(19)
    expect(picture.filter((s) => s.frames.length === 2)).toHaveLength(34)
  })

  it("places 87 pictures on pages, 3 in the tray, 91 on the cover: 88 placed", () => {
    expect(PHOTOS).toHaveLength(91)
    expect(onPages.size).toBe(87)
    expect(TRAY).toEqual(["88", "89", "90"])
    expect(TRAY.some((id) => onPages.has(id))).toBe(false)
    expect(COVER).toBe("91")
    expect(COVER_DESIGN.photo).toBe("91")
    expect(onPages.has(COVER)).toBe(false)
    expect(FACTS).toMatchObject({ photographs: 91, onPages: 87, placed: 88, unplaced: ["88", "89", "90"] })
  })

  it("trims the six frames the brief names; fitOff above 0 on 33 spreads", () => {
    const trimmed = PLATES.flatMap((p, k) => p.frames.filter((f) => f.fitOff > 0.01).map(() => k + 1))
    expect([...new Set(trimmed)]).toEqual([3, 4, 21, 23, 25, 47])
    expect(PLATES[2].frames.find((f) => f.photo === "06")?.fitOff).toBe(0.1111)
    expect(PLATES.filter((p) => p.frames.some((f) => f.fitOff > 0))).toHaveLength(33)
  })

  it("has one low-res picture: 87 at 137 ppi, every other frame at 174 or more", () => {
    const ppi = picture.flatMap((s) =>
      s.frames.map((f) => {
        const { w, h } = photoOf(f.photo)
        return { photo: f.photo, ppi: ppiOf({ name: fileName(f.photo), w, h }, f.box[2] * SPREAD_MM.w) }
      }),
    )
    expect(ppi.filter((p) => p.photo === "87").map((p) => p.ppi)).toEqual([137])
    expect(Math.min(...ppi.filter((p) => p.photo !== "87").map((p) => p.ppi))).toBeGreaterThanOrEqual(174)
    expect(FACTS.lowRes).toEqual(["87"])
  })

  it("gives the file sizes measured on the host", () => {
    expect(fileSize("01", 160)).toEqual({ w: 107, h: 160 })
    expect(fileSize("05", 1600)).toEqual({ w: 1600, h: 1200 })
    expect(fileSize("87", 3840)).toEqual({ w: 3024, h: 1134 })
    expect(fileSize("30", 3840)).toEqual({ w: 1285, h: 1928 })
  })
})

describe("sample photo addresses", () => {
  it("builds an address per id and width", () => {
    expect(photoSrc("07", 640)).toBe(`${BASE}07-640.webp`)
    expect(fileName("07")).toBe("07.webp")
  })

  it("swaps the width of a sample address only", () => {
    for (const w of WIDTHS) expect(atWidth(photoSrc("12", 160), w)).toBe(photoSrc("12", w))
    for (const other of ["./shelf/ruby-the-spaniel/04-160.webp",`${BASE}92-640.webp`, `${BASE}12-800.webp`, "blob:x"]) {
      expect(isSample(other)).toBe(false)
      expect(atWidth(other, 1600)).toBe(other)
    }
    expect(isSample(photoSrc("91", 3840))).toBe(true)
  })

  it("throws for an id outside the book", () => {
    expect(() => photoOf("92")).toThrow("no sample photo 92")
  })
})
