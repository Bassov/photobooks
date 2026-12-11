import { describe, expect, it } from "vitest"
import { COVER_DESIGN, PAGES, SPREADS, TITLE } from "../../sample/book"
import { photoSrc } from "../../sample/photos"
import { PHOTOS, TRAY } from "../../sample/thailand.data"
import { SAMPLE_BOOK, SAMPLE_MISSING, SAMPLE_PHOTOS } from "../../frame/demo/sampleBook"
import { MASTER_OF } from "../../masters/demo/masters"
import { BOOK, BOOK_COLOR, bookOf, bookPhotoId, COVER_COLOR, COVER_PHOTO, FOCUS, trayPhotoId } from "./book"
import { customOf } from "./custom"

/* Designer Spec rd-demo-book 1.4: the kit's tables of the sample book derive from the `sample/` module. */

describe("the sample book (Thailand, summer 2026)", () => {
  it("is the module's title, size and 110 pages in 55 spreads", () => {
    expect(SAMPLE_BOOK).toMatchObject({ title: TITLE, size: "28 × 21 cm", pages: 110, folder: "Thailand 2026", spread: "7–8" })
    expect(BOOK).toMatchObject({ title: TITLE, pages: PAGES })
    expect(BOOK.spreads).toHaveLength(55)
    expect(BOOK.spreads.map((s) => s.pages).slice(0, 4)).toEqual(["1–2", "3–4", "5–6", "7–8"])
    expect(BOOK.spreads.at(-1)?.pages).toBe("109–110")
  })

  it("holds each plate's pictures in its own frames, at 160 and centred", () => {
    BOOK.spreads.forEach((s, i) => {
      const plate = SPREADS[i]
      expect(s.photos.map((p) => p && trayPhotoId(p.id))).toEqual(plate?.frames.map((f) => f.photo))
      expect(s.layout.frames.map(({ x, y, w, h }) => [x, y, w, h])).toEqual(plate?.frames.map((f) => [...f.box]))
    })
    const focus = BOOK.spreads[FOCUS]
    expect(focus?.photos.map((p) => p?.id)).toEqual(["thailand/05", "thailand/06"])
    expect(focus?.photos[0]).toMatchObject({ src: photoSrc("05", 160), focus: { x: 0.5, y: 0.5 } })
    expect(focus?.layout.frames[1]?.x).toBeCloseTo(362.6 / 560, 4)
  })

  it("names every picture spread `Custom, 1 frame` or `Custom, 2 frames`, and the text spreads nothing", () => {
    const names = BOOK.spreads.map((s) => customOf(s)?.name ?? null)
    expect(names[0]).toBeNull()
    expect(names.at(-1)).toBeNull()
    expect(names.filter((n) => n === "Custom, 1 frame")).toHaveLength(19)
    expect(names.filter((n) => n === "Custom, 2 frames")).toHaveLength(34)
  })

  it("is the book's first spreads up to 110 pages, then the picture spreads again from pages 3–4", () => {
    expect(bookOf(26).spreads).toEqual(BOOK.spreads.slice(0, 13))
    const thick = bookOf(120)
    expect(thick.spreads).toHaveLength(60)
    expect(thick.spreads[55]?.photos).toEqual(BOOK.spreads[1]?.photos)
    expect(thick.spreads[55]?.pages).toBe("111–112")
    expect(thick.spreads[59]?.pages).toBe("119–120")
  })

  it("gives B to the title spread, none to the last and A to the 53 others", () => {
    expect(MASTER_OF[0]).toBe("B")
    expect(MASTER_OF.at(-1)).toBeNull()
    expect(MASTER_OF.filter((m) => m === "A")).toHaveLength(53)
  })

  it("has the cover's photo 91 and colours of hand-off 4.8", () => {
    expect(COVER_PHOTO.id).toBe(bookPhotoId("91"))
    expect(COVER_PHOTO.id).toBe(bookPhotoId(COVER_DESIGN.photo))
    expect([COVER_COLOR, BOOK_COLOR]).toEqual(["#324249", "#577380"])
  })
})

describe("the tray's photographs", () => {
  it("are the 91, 88 placed, the three of the tray unplaced, one low-res (87)", () => {
    expect(SAMPLE_PHOTOS).toHaveLength(PHOTOS.length)
    expect(SAMPLE_PHOTOS.filter((p) => p.placed)).toHaveLength(88)
    expect(SAMPLE_PHOTOS.filter((p) => !p.placed).map((p) => p.id)).toEqual([...TRAY])
    expect(SAMPLE_PHOTOS.filter((p) => p.lowRes).map((p) => p.id)).toEqual(["87"])
  })

  it("name their files `NN.webp`, ask the 160 picture and keep the ratio of their pixels", () => {
    const six = SAMPLE_PHOTOS.find((p) => p.id === "06")
    expect(six).toMatchObject({ file: "06.webp", src: photoSrc("06", 160), ratio: 0.75 })
  })

  it("sort by date taken: month, then number", () => {
    const byTaken = [...SAMPLE_PHOTOS].sort((a, b) => a.taken - b.taken)
    const month = (id: string) => PHOTOS.find((p) => p.id === id)?.month ?? ""
    for (let k = 1; k < byTaken.length; k++) {
      const [a, b] = [byTaken[k - 1]?.id ?? "", byTaken[k]?.id ?? ""]
      expect(month(a) < month(b) || (month(a) === month(b) && a < b)).toBe(true)
    }
  })

  it("miss 06 (pages 7–8) and 11 (pages 13–14) in the missing-files scenarios", () => {
    expect(SAMPLE_MISSING).toEqual(["06", "11"])
    const pages = SAMPLE_MISSING.map((id) => BOOK.spreads.find((s) => s.photos.some((p) => p?.id === bookPhotoId(id)))?.pages)
    expect(pages).toEqual(["7–8", "13–14"])
  })
})
