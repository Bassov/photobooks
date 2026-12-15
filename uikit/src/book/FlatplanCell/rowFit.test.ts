import { describe, expect, it } from "vitest"
import { needsSign } from "./rowFit"

// The Studio's number widths (hand-off rd-prod-w2-1 4.3: `1` needs 114 = 4 + 12 + 98, `110` 125 = 15 + 12 + 98)
const ONE = 4
const ONE_TEN = 15
// the rows of a cell of 266 and of 234 (half the cell less 2)
const WIDE = 131
const NARROW = 115

describe("needsSign (hand-off 4.3's table)", () => {
  it.each([
    ["`1`, Shuffle, …", ONE, false, WIDE, false],
    ["`1`, Shuffle, … in a narrow cell", ONE, false, NARROW, false],
    ["`110`, Shuffle, …", ONE_TEN, false, WIDE, false],
    ["`110`, Shuffle, … in a narrow cell: step 3", ONE_TEN, false, NARROW, true],
    ["`1`, ▲, under the pointer: steps 1, 2, 3", ONE, true, WIDE, true],
    ["`1`, ▲, under the pointer in a narrow cell", ONE, true, NARROW, true],
    ["`110`, ▲, under the pointer: steps 2, 3", ONE_TEN, true, WIDE, true],
    ["`110`, ▲, under the pointer in a narrow cell", ONE_TEN, true, NARROW, true],
  ])("%s", (_, numberWidth, warning, room, sign) => {
    expect(needsSign({ numberWidth, warning, room })).toBe(sign)
  })

  it("114 of 114 fits (a cell of 232); a hundredth less folds", () => {
    expect(needsSign({ numberWidth: ONE, warning: false, room: 114 })).toBe(false)
    expect(needsSign({ numberWidth: ONE, warning: false, room: 113.995 })).toBe(false)
    expect(needsSign({ numberWidth: ONE, warning: false, room: 113.98 })).toBe(true)
  })

  it("the folded warning takes 23: 137 with ▲ against 114 without", () => {
    expect(needsSign({ numberWidth: ONE, warning: true, room: 137 })).toBe(false)
    expect(needsSign({ numberWidth: ONE, warning: true, room: 136.98 })).toBe(true)
  })
})
