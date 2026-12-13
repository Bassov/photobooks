import { describe, expect, it } from "vitest"
import { fillWords } from "../../design/demo/fill"
import { SAMPLE_PHOTOS } from "../../frame/demo/sampleBook"
import type { TrayPhoto } from "../../frame/Tray/trayModel"
import { BOOK, FOCUS, type SampleBook } from "./book"
import { bookEmpties, bookFill, bookFillOff } from "./bookFill"
import { bookId } from "./missing"

const unplaced = SAMPLE_PHOTOS.filter((p) => !p.placed)
const allPlaced: TrayPhoto[] = SAMPLE_PHOTOS.map((p) => ({ ...p, placed: true }))

/** The sample book with the photo of frame `k` of spread `i` taken out (its frame left empty), for each pair. */
const emptying = (...at: readonly (readonly [number, number])[]): SampleBook => ({
  ...BOOK,
  spreads: BOOK.spreads.map((s, i) => ({
    ...s,
    photos: s.photos.map((p, k) => (at.some(([si, sk]) => si === i && sk === k) ? null : p)),
  })),
})

/** Pages 7–8 with 06's frame (on page 8) empty. */
const one = emptying([FOCUS, 1])
/** And pages 3–4's first frame. */
const two = emptying([1, 0], [FOCUS, 1])

describe("Fill empty frames on the book", () => {
  it("finds no empty frame in the sample book, and an emptied one by its page", () => {
    expect(bookEmpties(BOOK)).toEqual([])
    expect(bookEmpties(one)).toEqual([{ spread: FOCUS, id: "1", frame: 1, pages: "8" }])
    expect(bookEmpties(one, 0)).toEqual([])
  })

  it("puts the tray's first unplaced photo in it, a photo not in the book yet", () => {
    const first = unplaced[0]
    if (!first) throw new Error("the sample tray has no unplaced photo")
    const book = new Set(BOOK.spreads.flatMap((s) => s.photos.flatMap((p) => (p ? [p.id] : []))))
    expect(book.has(bookId(first.id))).toBe(false)
    const done = bookFill(one, SAMPLE_PHOTOS)
    expect(done.placed).toBe(1)
    expect(done.left).toBe(0)
    expect(Object.keys(done.spreads)).toEqual([String(FOCUS)])
    expect(done.spreads[FOCUS]?.[1]?.id).toBe(bookId(first.id))
    expect(done.spreads[FOCUS]?.[0]).toEqual(BOOK.spreads[FOCUS]?.photos[0])
    expect(fillWords(done)).toBe("1 photo placed in the empty frame on page 8")
  })

  it("fills the empty frames in page order and only the spread named", () => {
    const whole = bookFill(two, SAMPLE_PHOTOS)
    expect(whole.put.map((p) => [p.at.spread, p.at.frame])).toEqual([
      [1, 0],
      [FOCUS, 1],
    ])
    expect(whole.put.map((p) => p.photo.id)).toEqual(unplaced.slice(0, 2).map((p) => bookId(p.id)))
    const only = bookFill(two, SAMPLE_PHOTOS, FOCUS)
    expect(only.put.map((p) => [p.at.spread, p.at.frame])).toEqual([[FOCUS, 1]])
    expect(Object.keys(only.spreads)).toEqual([String(FOCUS)])
  })

  it("counts the frames left when the tray runs out", () => {
    const tray = [...allPlaced.slice(1), { ...allPlaced[0], placed: false } as TrayPhoto]
    const done = bookFill(two, tray)
    expect([done.placed, done.left]).toEqual([1, 1])
    expect(fillWords(done)).toBe("1 photo placed. 1 frame is still empty")
  })

  it("is off with its reason: no empty frame, then every photo placed", () => {
    expect(bookFillOff(BOOK, SAMPLE_PHOTOS)).toBe("No empty frames in the book")
    expect(bookFillOff(one, SAMPLE_PHOTOS)).toBeNull()
    expect(bookFillOff(one, SAMPLE_PHOTOS, FOCUS)).toBeNull()
    expect(bookFillOff(one, SAMPLE_PHOTOS, 0)).toBe("No empty frames on this spread")
    expect(bookFillOff(one, allPlaced)).toBe("Every photo is placed")
    const full = bookFill(one, SAMPLE_PHOTOS)
    const filled = { ...one, spreads: one.spreads.map((s, i) => ({ ...s, photos: full.spreads[i] ?? s.photos })) }
    expect(bookFillOff(filled, SAMPLE_PHOTOS)).toBe("No empty frames in the book")
  })
})
