import { describe, expect, it } from "vitest"
import { fillWords } from "../../design/demo/fill"
import { SAMPLE_PHOTOS } from "../../frame/demo/sampleBook"
import type { TrayPhoto } from "../../frame/Tray/trayModel"
import { BOOK, FOCUS, type SampleBook } from "./book"
import { bookEmpties, bookFill, bookFillOff } from "./bookFill"
import { bookId } from "./missing"

const unplaced = SAMPLE_PHOTOS.filter((p) => !p.placed)
const allPlaced: TrayPhoto[] = SAMPLE_PHOTOS.map((p) => ({ ...p, placed: true }))

/** The sample book with the first photo of spread 0 taken out (its frame left empty). */
const emptied: SampleBook = {
  ...BOOK,
  spreads: BOOK.spreads.map((s, i) => (i === 0 ? { ...s, photos: s.photos.map((p, k) => (k === 0 ? null : p)) } : s)),
}

describe("Fill empty frames on the book", () => {
  it("finds pages 7–8's empty fifth frame as the sample book's only one", () => {
    expect(bookEmpties(BOOK)).toEqual([{ spread: FOCUS, id: "4", frame: 4, pages: "8" }])
    expect(bookEmpties(BOOK, 0)).toEqual([])
  })

  it("puts the tray's first unplaced photo in it, a photo not in the book yet", () => {
    const first = unplaced[0]
    if (!first) throw new Error("the sample tray has no unplaced photo")
    const book = new Set(BOOK.spreads.flatMap((s) => s.photos.flatMap((p) => (p ? [p.id] : []))))
    expect(book.has(bookId(first.id))).toBe(false)
    const done = bookFill(BOOK, SAMPLE_PHOTOS)
    expect(done.placed).toBe(1)
    expect(done.left).toBe(0)
    expect(Object.keys(done.spreads)).toEqual([String(FOCUS)])
    expect(done.spreads[FOCUS]?.[4]?.id).toBe(bookId(first.id))
    expect(done.spreads[FOCUS]?.slice(0, 4)).toEqual(BOOK.spreads[FOCUS]?.photos.slice(0, 4))
    expect(fillWords(done)).toBe("1 photo placed in the empty frame on page 8")
  })

  it("fills the empty frames in page order and only the spread named", () => {
    const whole = bookFill(emptied, SAMPLE_PHOTOS)
    expect(whole.put.map((p) => [p.at.spread, p.at.frame])).toEqual([
      [0, 0],
      [FOCUS, 4],
    ])
    expect(whole.put.map((p) => p.photo.id)).toEqual(unplaced.slice(0, 2).map((p) => bookId(p.id)))
    const one = bookFill(emptied, SAMPLE_PHOTOS, FOCUS)
    expect(one.put.map((p) => [p.at.spread, p.at.frame])).toEqual([[FOCUS, 4]])
    expect(Object.keys(one.spreads)).toEqual([String(FOCUS)])
  })

  it("counts the frames left when the tray runs out", () => {
    const tray = [...allPlaced.slice(1), { ...allPlaced[0], placed: false } as TrayPhoto]
    const done = bookFill(emptied, tray)
    expect([done.placed, done.left]).toEqual([1, 1])
    expect(fillWords(done)).toBe("1 photo placed. 1 frame is still empty")
  })

  it("is off with its reason: no empty frame, then every photo placed", () => {
    expect(bookFillOff(BOOK, SAMPLE_PHOTOS)).toBeNull()
    expect(bookFillOff(BOOK, SAMPLE_PHOTOS, FOCUS)).toBeNull()
    expect(bookFillOff(BOOK, SAMPLE_PHOTOS, 0)).toBe("No empty frames on this spread")
    expect(bookFillOff(BOOK, allPlaced)).toBe("Every photo is placed")
    const full = bookFill(BOOK, SAMPLE_PHOTOS)
    const filled = { ...BOOK, spreads: BOOK.spreads.map((s, i) => ({ ...s, photos: full.spreads[i] ?? s.photos })) }
    expect(bookFillOff(filled, SAMPLE_PHOTOS)).toBe("No empty frames in the book")
  })
})
