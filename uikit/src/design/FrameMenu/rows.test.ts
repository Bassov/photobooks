import { describe, expect, it } from "vitest"
import { type FrameMenuKind, menuRows } from "./rows"

const fitRow = (kind: FrameMenuKind, fitted?: boolean) =>
  menuRows(kind, fitted === undefined ? {} : { fitted })
    .flat()
    .find((r) => r.id === "fit")

// The product's `src/editor/frameMenuModel.ts`: a filled photo offers `Fit photo to frame`, a fitted one `Fill frame`
// (rd-prod-w3 §9, KD6).
describe("the fit row", () => {
  it("reads Fit photo to frame on a photo that fills its frame", () => {
    expect(fitRow("photo")?.label).toBe("Fit photo to frame")
    expect(fitRow("photo", false)?.label).toBe("Fit photo to frame")
  })

  it("reads Fill frame on a fitted photo, locked or not", () => {
    expect(fitRow("photo", true)?.label).toBe("Fill frame")
    expect(fitRow("locked", true)?.label).toBe("Fill frame")
  })

  it("is absent where there is no photo", () => {
    for (const kind of ["empty", "text", "several"] as const) expect(fitRow(kind, true)).toBeUndefined()
  })
})
