import { describe, expect, it } from "vitest"
import { titleLines } from "./TextFrame"

describe("titleLines (Designer spec rd-design-2 1.4)", () => {
  it.each([
    [39.8, 2], // every Title still of today
    [45.5, 2], // TX01's S drag at 20 px
    [48.2, 2],
    [48.3, 3], // the third line needs H ≥ 48.3
    [51.2, 3], // at 40 px
    [84.5, 5], // at the guide (TX09)
  ])("a Title %d mm high shows %d whole lines", (h, n) => {
    expect(titleLines(h)).toBe(n)
  })

  it("counts from the spread it is given: half as wide, twice the lines' room", () => {
    expect(titleLines(48.3, { w: 560, h: 210 })).toBe(3)
    expect(titleLines(24.15, { w: 280, h: 105 })).toBe(3)
    expect(titleLines(48.3, { w: 280, h: 105 })).toBe(6)
  })

  it("never shows fewer than one line", () => {
    expect(titleLines(2)).toBe(1)
    expect(titleLines(0)).toBe(1)
  })
})
