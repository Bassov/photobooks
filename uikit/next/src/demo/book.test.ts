import { describe, expect, it } from "vitest"
import { checkOf, emptyFrames, factsOf, sampleOpen, secondTitle } from "./book"

describe("the demo's book", () => {
  it("opens the Oahu book with one empty frame, on page 8", () => {
    const open = sampleOpen()
    expect(open).toMatchObject({ slug: "my", title: "Oahu, February 2026", pages: 26, kept: true, published: true })
    expect(open.spreads).toHaveLength(13)
    expect(emptyFrames(open)).toEqual([{ spread: 3, frame: 4, page: 8 }])
  })

  it("counts a frame on the left page by its centre, and none once every frame has a photo", () => {
    const open = sampleOpen()
    const focus = open.spreads[3]
    const photo = open.spreads[0].photos[0]
    const left = { ...focus.layout, frames: focus.layout.frames.map((f, k) => (k === 4 ? { ...f, x: 0.1 } : f)) }
    expect(emptyFrames({ spreads: [focus, { ...focus, layout: left }] }).map((e) => e.page)).toEqual([2, 3])
    const filled = open.spreads.map((s) => ({ ...s, photos: s.photos.map((p) => p ?? photo) }))
    expect(emptyFrames({ spreads: filled })).toEqual([])
  })

  it("reads the facts under the cover from the book", () => {
    expect(factsOf(sampleOpen())).toEqual(["28 × 21 cm", "26 pages", "Generic print shop"])
    expect(factsOf({ size: "21 × 21 cm", pages: 1, shop: "Lulu Photo book" })).toEqual([
      "21 × 21 cm",
      "1 page",
      "Lulu Photo book",
    ])
  })

  it("checks the book as Finish lists it: the pages and the empty frames counted, gone at 0", () => {
    const open = sampleOpen()
    expect(checkOf(open)).toEqual([
      { kind: "fine", text: "26 pages, within Generic's 20–120" },
      { kind: "look", text: "3 photos under 150 ppi", shows: "book:2" },
      { kind: "look", text: "1 empty frame on page 8", shows: "spread:8" },
      { kind: "look", text: "Text overflows on page 8", shows: "spread:8" },
    ])
    const focus = open.spreads[3]
    const photo = open.spreads[0].photos[0]
    const two = { ...focus, photos: focus.photos.map((p, k) => (k === 0 ? null : p)) }
    expect(checkOf({ spreads: [two], pages: 2 }).map((r) => r.text)).toEqual([
      "2 pages, within Generic's 20–120",
      "3 photos under 150 ppi",
      "2 empty frames on pages 1, 2",
      "Text overflows on page 8",
    ])
    expect(checkOf({ spreads: [two], pages: 2 })[2]?.shows).toBe("book:1")
    const filled = open.spreads.map((s) => ({ ...s, photos: s.photos.map((p) => p ?? photo) }))
    expect(checkOf({ spreads: filled, pages: 26 }).map((r) => r.text)).not.toContain("1 empty frame on page 8")
    expect(checkOf({ spreads: filled, pages: 26 })).toHaveLength(3)
  })

  it("titles a second book from the same folder (2), then (3)", () => {
    const title = "Oahu, February 2026"
    expect(secondTitle(title, ["Ruby"])).toBe(title)
    expect(secondTitle(title, [title, "Ruby"])).toBe("Oahu, February 2026 (2)")
    expect(secondTitle(title, [title, "Oahu, February 2026 (2)"])).toBe("Oahu, February 2026 (3)")
  })
})
