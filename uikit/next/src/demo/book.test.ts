import { describe, expect, it } from "vitest"
import { emptyFrames, factsOf, sampleOpen, secondTitle } from "./book"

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

  it("titles a second book from the same folder (2), then (3)", () => {
    const title = "Oahu, February 2026"
    expect(secondTitle(title, ["Ruby"])).toBe(title)
    expect(secondTitle(title, [title, "Ruby"])).toBe("Oahu, February 2026 (2)")
    expect(secondTitle(title, [title, "Oahu, February 2026 (2)"])).toBe("Oahu, February 2026 (3)")
  })
})
