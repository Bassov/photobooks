import { describe, expect, it } from "vitest"
import { SAMPLE_PHOTOS } from "../../frame/demo/sampleBook"
import { trayCounts } from "../../frame/Tray/trayModel"
import { emptyCount } from "../Flatplan/Flatplan"
import { CUSTOM_BOOK } from "../scenarios/layouts-shuffle/09-custom"
import { scenarios as dragPlace } from "../scenarios/drag-place-replace/01-arrange-photo"
import { BOOK, bookPhotoId, COVER_PHOTO, FOCUS, type SampleBook } from "./book"
import { coverOn, trayOf } from "./trayOf"

/* The tray of the sample book as it stands: the one source of `N of 91 placed` (hand-off rd-demo-book 4.8). */

const placedIds = (book: SampleBook, cover: string | null) =>
  trayOf(book, cover).flatMap((p) => (p.placed ? [p.id] : []))
const unplaced = (book: SampleBook, cover: string | null) =>
  trayOf(book, cover).flatMap((p) => (p.placed ? [] : [p.id]))

describe("trayOf (hand-off rd-demo-book 4.8)", () => {
  it("at rest is the sample's tray: 87 on the pages and 91 on the cover, 88 of 91, one low-res", () => {
    const tray = trayOf(BOOK, COVER_PHOTO.id)
    expect(tray).toEqual(SAMPLE_PHOTOS)
    expect(trayCounts(tray)).toMatchObject({ placed: 88, all: 91, unplaced: 3, lowRes: 1 })
  })

  it("the cover's photo removed: 91 back in the tray, 87 of 91", () => {
    expect(trayCounts(trayOf(BOOK, null))).toMatchObject({ placed: 87, unplaced: 4 })
    expect(unplaced(BOOK, null)).toEqual(["88", "89", "90", "91"])
  })

  it("a photo on the cover from the tray is placed, the one it replaced is not", () => {
    expect(placedIds(BOOK, bookPhotoId("88"))).toContain("88")
    expect(unplaced(BOOK, bookPhotoId("88"))).toEqual(["89", "90", "91"])
  })

  it("87's pages taken away: 87 unplaced, no low-res left", () => {
    const book = { ...BOOK, spreads: BOOK.spreads.filter((s) => s.pages !== "107–108") }
    const tray = trayOf(book, COVER_PHOTO.id)
    expect(trayCounts(tray)).toMatchObject({ placed: 87, lowRes: 0 })
    expect(tray.find((p) => p.id === "87")).toMatchObject({ placed: false, lowRes: false })
  })

  it("Empty frames (M270): Remove on page 8 leaves 05 on 7–8 and 06 in the tray, 87 of 91", () => {
    const book = dragPlace.find((s) => s.name === "Empty frames")?.start.book ?? BOOK
    expect(book.spreads[FOCUS]?.photos.map((p) => p?.id ?? null)).toEqual([bookPhotoId("05"), null])
    expect(book.spreads[FOCUS]?.pages).toBe("7–8")
    expect(emptyCount(book, FOCUS)).toBe("1 empty")
    expect(trayCounts(trayOf(book, COVER_PHOTO.id)).placed).toBe(87)
    expect(unplaced(book, COVER_PHOTO.id)).toEqual(["06", "88", "89", "90"])
  })

  it("Custom, 10 frames (M271): 05 and 06 in the drawn frames, 88 of 91", () => {
    const photos = CUSTOM_BOOK.spreads[FOCUS]?.photos ?? []
    expect(photos).toHaveLength(10)
    expect(photos.flatMap((p) => (p ? [p.id] : []))).toEqual([bookPhotoId("05"), bookPhotoId("06")])
    expect(trayCounts(trayOf(CUSTOM_BOOK, COVER_PHOTO.id)).placed).toBe(88)
  })
})

describe("coverOn", () => {
  it("is the cover's photo unless its place is bare; a missing file still stands there", () => {
    const cover = { photo: { id: bookPhotoId("91") } }
    expect(coverOn(cover)).toBe(bookPhotoId("91"))
    expect(coverOn({ ...cover, photoState: "missing" })).toBe(bookPhotoId("91"))
    expect(coverOn({ ...cover, photoState: "none" })).toBeNull()
  })
})
