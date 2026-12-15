import { describe, expect, it } from "vitest"
import { RULER_PX } from "../../design/types"
import { MASTER_INSETS, MASTER_RULER_INSETS } from "./insets"

describe("master insets", () => {
  it("keeps the band's room above and the bar's under the spread", () => {
    expect(MASTER_INSETS).toEqual({ top: 58, right: 42, bottom: 94, left: 42 })
  })

  it("adds the rulers' room along the top and the left", () => {
    expect(MASTER_RULER_INSETS).toEqual({ top: 58 + RULER_PX, right: 30, bottom: 94, left: 54 })
    expect(RULER_PX).toBe(22)
  })
})
