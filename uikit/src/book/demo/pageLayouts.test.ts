import { describe, expect, it } from "vitest"
import type { Frame } from "../types"
import { PAGE_MM, PAGE_OWN, PAGE_TEMPLATES, pageContactSheet, pageLayouts } from "./pageLayouts"

/** A frame in mm on the 280 × 210 page, rounded to 0.01. */
const mm = (f: Frame) =>
  [f.x * PAGE_MM.w, f.y * PAGE_MM.h, f.w * PAGE_MM.w, f.h * PAGE_MM.h].map((v) => Math.round(v * 100) / 100)

/** Hand-off rd-prod-w2-2 4.2: the ten on the last page (a left-hand page), x, y, w, h in mm. */
const LAST: readonly (readonly [string, string, readonly (readonly number[])[]])[] = [
  ["full-bleed", "Full bleed", [[0, 0, 280, 210]]],
  ["one-per-page", "One per page", [[18, 18, 241, 174]]],
  ["panorama", "Panorama", [[18, 70.57, 241, 68.86]]],
  ["framed-single", "Framed single", [[141, 18, 118, 174]]],
  [
    "offset-pair",
    "Offset pair",
    [
      [18, 18, 118, 121.8],
      [141, 70.2, 118, 121.8],
    ],
  ],
  [
    "two-portraits",
    "Two portraits",
    [
      [18, 26.33, 118, 157.33],
      [141, 26.33, 118, 157.33],
    ],
  ],
  [
    "hero-two",
    "Hero + two",
    [
      [18, 18, 118, 174],
      [141, 18, 118, 84.5],
      [141, 107.5, 118, 84.5],
    ],
  ],
  [
    "three-across",
    "Three across",
    [
      [18, 66.5, 77, 77],
      [100, 66.5, 77, 77],
      [182, 66.5, 77, 77],
    ],
  ],
  [
    "landscape-two-portraits",
    "Landscape + two portraits",
    [
      [75.13, 18, 126.75, 84.5],
      [45.31, 107.5, 63.38, 84.5],
      [168.31, 107.5, 63.38, 84.5],
    ],
  ],
  [
    "hero-grid",
    "Hero + grid",
    [
      [18, 18, 118, 174],
      [141, 18, 56.5, 84.5],
      [202.5, 18, 56.5, 84.5],
      [141, 107.5, 56.5, 84.5],
      [202.5, 107.5, 56.5, 84.5],
    ],
  ],
]

const close = (got: readonly number[], want: readonly number[]) => {
  expect(got).toHaveLength(want.length)
  got.forEach((v, k) => expect(Math.abs(v - (want[k] ?? NaN))).toBeLessThanOrEqual(0.011))
}

describe("pageLayouts", () => {
  it("lays the ten on the last page as hand-off 4.2's table, in the sheet's order", () => {
    const got = pageLayouts("left")
    expect(got.map((l) => [l.id, l.name])).toEqual(LAST.map(([id, name]) => [id, name]))
    got.forEach((l, i) => {
      const want = LAST[i]?.[2] ?? []
      expect(l.frames).toHaveLength(want.length)
      l.frames.forEach((f, k) => close(mm(f), want[k] ?? []))
    })
  })

  it("moves every frame 3 mm right on page 1 (its bound edge on the left), Full bleed excepted", () => {
    const left = pageLayouts("left")
    const right = pageLayouts("right")
    expect(right.map((l) => l.id)).toEqual(left.map((l) => l.id))
    right.forEach((l, i) => {
      const shift = l.id === "full-bleed" ? 0 : 3
      l.frames.forEach((f, k) => {
        const [x, ...rest] = mm(f)
        const [x0, ...rest0] = mm(left[i]?.frames[k] ?? { x: NaN, y: NaN, w: NaN, h: NaN })
        expect(Math.abs((x ?? NaN) - (x0 ?? NaN) - shift)).toBeLessThanOrEqual(0.011)
        expect(rest).toEqual(rest0)
      })
    })
  })
})

describe("pageContactSheet", () => {
  it("gives six frames of 77 × 84.5 mm for 3 × 2 at margin 18, gap 5 on the last page", () => {
    const sheet = pageContactSheet("left", 3, 2, 18, 5)
    expect(sheet.id).toBe("contact-3x2")
    expect(sheet.name).toBe("Contact sheet")
    const want = [18, 100, 182].map((x) => [x, 18]).concat([18, 100, 182].map((x) => [x, 107.5]))
    expect(sheet.frames).toHaveLength(6)
    sheet.frames.forEach((f, k) => close(mm(f), [...(want[k] ?? []), 77, 84.5]))
  })

  it("keeps margin + 3 from the bound edge on page 1", () => {
    const sheet = pageContactSheet("right", 3, 2, 18, 5)
    close(mm(sheet.frames[0] ?? { x: NaN, y: NaN, w: NaN, h: NaN }), [21, 18, 77, 84.5])
    const last = sheet.frames[5] ?? { x: NaN, y: NaN, w: NaN, h: NaN }
    // the outside margin of a right-hand page is on its right
    expect(Math.round((PAGE_MM.w - (last.x + last.w) * PAGE_MM.w) * 100) / 100).toBe(18)
  })
})

describe("the sample's one-page templates and own arrangement", () => {
  it("names the two templates and lays them on the grid's rows", () => {
    expect(PAGE_TEMPLATES.map((t) => [t.id, t.name])).toEqual([
      ["last-page", "Last page"],
      ["title-strip", "Title strip"],
    ])
    close(mm(PAGE_TEMPLATES[0]?.frames[0] ?? { x: NaN, y: NaN, w: NaN, h: NaN }), [18, 18, 241, 129.25])
    close(mm(PAGE_TEMPLATES[1]?.frames[0] ?? { x: NaN, y: NaN, w: NaN, h: NaN }), [18, 107.5, 241, 84.5])
  })

  it("draws four frames by hand inside the last page's margins", () => {
    expect(PAGE_OWN).toHaveLength(4)
    close(mm(PAGE_OWN[0] ?? { x: NaN, y: NaN, w: NaN, h: NaN }), [18, 18, 91.58, 174])
    close(mm(PAGE_OWN[3] ?? { x: NaN, y: NaN, w: NaN, h: NaN }), [193.93, 80.64, 65.07, 52.2])
  })
})
