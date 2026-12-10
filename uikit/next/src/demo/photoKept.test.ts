import { describe, expect, it } from "vitest"
import { cropsOf } from "../book/demo/paper"
import type { Crop } from "../book/SpreadPaper/SpreadPaper"
import { designSpreadOf, madeSpreadOf, paperBookOf, sampleOpen } from "./book"

/* demo-photo-kept: what a photo was given in Design (its whole crop) leaves with Design, stays on the spread's paper
   and comes back to the whole book, Arrange and Design itself. */

const GIVEN: Crop = {
  zoom: 140,
  x: 0.2,
  y: -0.1,
  turn: 1,
  focus: { x: 0.3, y: 0.5 },
  straighten: 10,
  flipH: true,
  adjust: { Brightness: 20, Contrast: 0, Saturation: -10 },
}
const AS_PLACED: Crop = { zoom: 100, x: 0, y: 0, turn: 0 }

describe("a photo's crop leaves Design with the spread (demo-photo-kept)", () => {
  const book = paperBookOf(sampleOpen())
  const was = book.spreads[0]
  if (!was) throw new Error("no spread 1–2")
  const o = designSpreadOf(book, 0, "A")
  const photos = o.spread.frames.filter((f) => f.kind === "photo")
  const [first, second] = photos
  if (!first || !second) throw new Error("spread 1–2 holds fewer than two photos")

  it("is written on the frame's layer and read back by slot for the whole book and Arrange", () => {
    const back = madeSpreadOf(was, 0, o.spread.frames, o.angles, o.styles, { [second.id]: GIVEN })
    const slot = back.made?.layers.find((l) => l.kind === "frame" && l.crop)
    expect(slot).toMatchObject({ kind: "frame", crop: GIVEN })
    const crops = cropsOf(back)
    expect(crops).toHaveLength(was.layout.frames.length)
    expect(crops?.filter((c) => c === GIVEN)).toHaveLength(1)
    expect(crops?.filter((c) => c !== GIVEN).every((c) => JSON.stringify(c) === JSON.stringify(AS_PLACED))).toBe(true)
    expect(back.layout).toBe(was.layout)
    expect(back.photos).toEqual(was.photos)
  })

  it("opens Design again with the crop on its frame", () => {
    const back = madeSpreadOf(was, 0, o.spread.frames, o.angles, o.styles, { [first.id]: GIVEN })
    const again = designSpreadOf({ ...book, spreads: book.spreads.map((s, i) => (i === 0 ? back : s)) }, 0, "A")
    expect(again.crops).toEqual({ [first.id]: GIVEN })
  })

  it("writes nothing for a crop that changes nothing, nor for an empty frame", () => {
    const placed = madeSpreadOf(was, 0, o.spread.frames, o.angles, o.styles, {
      [first.id]: { ...AS_PLACED, adjust: { Brightness: 0, Contrast: 0, Saturation: 0 } },
    })
    expect(placed).toEqual(was)
    expect(cropsOf(placed)).toBeUndefined()
    const emptied = o.spread.frames.map((f) => (f.id === first.id ? { ...f, kind: "empty" as const, photo: undefined } : f))
    const back = madeSpreadOf(was, 0, emptied, o.angles, o.styles, { [first.id]: GIVEN })
    expect(cropsOf(back)).toBeUndefined()
  })

  it("is not read from a paper whose frames are no longer the layout's", () => {
    const back = madeSpreadOf(was, 0, o.spread.frames, o.angles, o.styles, { [first.id]: GIVEN })
    expect(cropsOf({ ...back, layout: { ...back.layout, frames: back.layout.frames.slice(1) } })).toBeUndefined()
    expect(cropsOf(undefined)).toBeUndefined()
  })
})
